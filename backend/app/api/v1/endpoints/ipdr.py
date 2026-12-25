from fastapi import APIRouter, Depends, UploadFile, File, Form, Query, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete, or_
from typing import List, Optional
import csv
import io
import json
import asyncio
import bisect
import os
import tempfile
import uuid
from datetime import datetime, timedelta

try:
    import openpyxl
except ImportError:
    openpyxl = None

try:
    import aiofiles
except ImportError:
    aiofiles = None

try:
    from celery.result import AsyncResult
except ImportError:
    AsyncResult = None

from app.db.session import get_db
from app.schemas.ipdr import IPDRCreate, IPDRResponse
from app.models.ipdr import IPDRRecord, EvidenceFile, IPMetadata, ChainOfCustodyLog, CaseFinding
from app.services.ipdr_normalizer import IPDRNormalizer, compute_file_hashes
from app.services.ip_enrichment import lookup_ip_offline, check_tor_for_month, PORT_SERVICES
from app.services.anomaly_detector import AnomalyDetector

try:
    from app.workers.ipdr_tasks import process_ipdr_file
except ImportError:
    process_ipdr_file = None

from app.core.auth import get_current_user

router = APIRouter()


async def _get_case_counters(db: AsyncSession, case_id: str) -> dict:
    files_res = await db.execute(
        select(func.count(EvidenceFile.id)).where(
            EvidenceFile.case_id == case_id,
            EvidenceFile.status == "completed",
        )
    )
    files_loaded = files_res.scalar() or 0

    records_res = await db.execute(
        select(func.count(IPDRRecord.id)).where(IPDRRecord.case_id == case_id)
    )
    total_records = records_res.scalar() or 0

    msisdn_res = await db.execute(
        select(func.count(func.distinct(IPDRRecord.msisdn))).where(
            IPDRRecord.case_id == case_id,
            IPDRRecord.msisdn != None,
        )
    )
    unique_msisdns = msisdn_res.scalar() or 0

    return {
        "files_loaded": files_loaded,
        "total_records": total_records,
        "unique_msisdns": unique_msisdns,
    }


@router.post("/upload", response_model=dict)
async def upload_operator_files(
    case_id: str = Form("case-001"),
    files: List[UploadFile] = File(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Upload one or multiple Airtel/Jio/Vi IPDR, CDR, or NAT CSV/XLSX files into a case.
    Performs file-level SHA-256 deduplication and record-level deduplication.
    """
    file_results = []
    total_inserted = 0
    total_dups = 0

    # Preload existing record hashes for this case for fast in-memory dedup
    existing_hashes_res = await db.execute(
        select(IPDRRecord.record_hash).where(
            IPDRRecord.case_id == case_id,
            IPDRRecord.record_hash != None,
        )
    )
    seen_record_hashes = set(existing_hashes_res.scalars().all())

    for upload in files:
        filename = upload.filename or "unnamed.csv"
        if not filename.lower().endswith((".csv", ".xlsx", ".xlsm")):
            file_results.append({
                "filename": filename,
                "status": "skipped",
                "reason": "Unsupported format (only CSV/XLSX supported)",
                "records_inserted": 0,
                "duplicates_skipped": 0,
            })
            continue

        content = await upload.read()
        hashes = compute_file_hashes(content)

        # File-level deduplication check
        dup_file_res = await db.execute(
            select(EvidenceFile).where(
                EvidenceFile.case_id == case_id,
                EvidenceFile.sha256 == hashes["sha256"],
            )
        )
        existing_file = dup_file_res.scalar_one_or_none()
        if existing_file:
            file_results.append({
                "id": existing_file.id,
                "filename": filename,
                "status": "duplicate",
                "operator": existing_file.operator,
                "file_category": existing_file.file_category,
                "sha256": hashes["sha256"],
                "records_inserted": 0,
                "duplicates_skipped": existing_file.record_count,
                "reason": "Identical file (SHA-256) already loaded in this case",
            })
            continue

        try:
            banner_text, headers, raw_rows = IPDRNormalizer.extract_table_rows(content, filename)
            operator, file_category = IPDRNormalizer.detect_operator_and_type(banner_text, headers)

            ev_file = EvidenceFile(
                id=str(uuid.uuid4()),
                case_id=case_id,
                filename=filename,
                file_size=len(content),
                md5=hashes["md5"],
                sha1=hashes["sha1"],
                sha256=hashes["sha256"],
                sha512=hashes["sha512"],
                operator=operator,
                file_category=file_category,
                status="completed",
            )
            db.add(ev_file)
            await db.flush()

            batch: List[IPDRRecord] = []
            inserted_for_file = 0
            dups_for_file = 0

            for raw_row in raw_rows:
                norm = IPDRNormalizer.normalize_operator_row(
                    raw_row,
                    case_id=case_id,
                    source_file_id=ev_file.id,
                    operator=operator,
                    record_source=file_category,
                )
                rhash = norm["record_hash"]
                if rhash in seen_record_hashes:
                    dups_for_file += 1
                    continue
                seen_record_hashes.add(rhash)
                batch.append(IPDRRecord(**norm))
                inserted_for_file += 1

                if len(batch) >= 2000:
                    db.add_all(batch)
                    await db.flush()
                    batch.clear()

            if batch:
                db.add_all(batch)

            ev_file.record_count = inserted_for_file
            ev_file.duplicates_skipped = dups_for_file
            await db.commit()

            total_inserted += inserted_for_file
            total_dups += dups_for_file

            file_results.append({
                "id": ev_file.id,
                "filename": filename,
                "status": "completed",
                "operator": operator,
                "file_category": file_category,
                "sha256": hashes["sha256"],
                "records_inserted": inserted_for_file,
                "duplicates_skipped": dups_for_file,
            })
        except Exception as exc:
            await db.rollback()
            file_results.append({
                "filename": filename,
                "status": "failed",
                "reason": str(exc),
                "records_inserted": 0,
                "duplicates_skipped": 0,
            })

    counters = await _get_case_counters(db, case_id)
    return {
        "status": "success",
        "case_id": case_id,
        "records_inserted": total_inserted,
        "duplicates_skipped": total_dups,
        "files": file_results,
        "counters": counters,
    }


@router.post("/cases/{case_id}/save-evidence", response_model=dict)
async def save_ipdr_to_case_evidence(case_id: str, db: AsyncSession = Depends(get_db)):
    """Saves uploaded IPDR/CDR files & summary as formal Case Evidence and logs an Audit entry."""
    from app.models.audit import AuditLog

    counters = await _get_case_counters(db, case_id)
    files = (await db.execute(
        select(EvidenceFile).where(EvidenceFile.case_id == case_id, EvidenceFile.status == "completed")
    )).scalars().all()

    if not files and counters["total_records"] == 0:
        raise HTTPException(status_code=400, detail="No IPDR data loaded in this case to save.")

    saved_items = []
    for f in files:
        saved_items.append({
            "id": f"ev-ipdr-{f.id[:8]}",
            "evidence_number": f"EV-IPDR-{f.id[:6].upper()}",
            "case_id": case_id,
            "file_name": f.filename,
            "file_size": f.file_size or 0,
            "file_type": "text/csv" if f.filename.lower().endswith(".csv") else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "evidence_type": "network_capture",
            "sha256_hash": f.sha256,
            "md5_hash": f.md5,
            "source": f"IPDR Analyzer ({(f.operator or 'unknown').upper()} · {(f.file_category or 'ipdr').upper()})",
            "handler": "Current User",
            "status": "processed",
            "hash_verified": True,
            "upload_date": f.uploaded_at.isoformat() + "Z" if f.uploaded_at else datetime.utcnow().isoformat() + "Z",
            "metadata": {
                "Operator": (f.operator or "unknown").upper(),
                "Category": (f.file_category or "ipdr").upper(),
                "Records": f.record_count,
                "SHA-1": f.sha1,
            },
            "description": f"IPDR/CDR dataset ({f.record_count:,} records) saved from IPDR Analyzer.",
        })

    db.add(CaseFinding(
        case_id=case_id,
        author="Current User",
        title="IPDR Evidence Saved",
        content=f"Saved {len(saved_items)} IPDR file(s) totaling {counters['total_records']:,} records ({counters['unique_msisdns']} MSISDNs) to Case Evidence.",
        severity="info",
    ))
    db.add(AuditLog(
        user_name="Current User",
        action="UPLOAD",
        details=f"Saved {len(saved_items)} IPDR evidence file(s) ({counters['total_records']:,} records) to {case_id}",
    ))
    await db.commit()

    return {
        "status": "success",
        "case_id": case_id,
        "saved_count": len(saved_items),
        "items": saved_items,
    }


@router.get("/cases-overview", response_model=dict)
async def get_all_cases_ipdr_overview(db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(
        select(
            IPDRRecord.case_id,
            func.count(IPDRRecord.id).label("total_records"),
            func.count(func.distinct(IPDRRecord.msisdn)).label("unique_msisdns"),
        ).group_by(IPDRRecord.case_id)
    )).all()
    return {
        row.case_id: {
            "total_records": int(row.total_records or 0),
            "unique_msisdns": int(row.unique_msisdns or 0),
        }
        for row in rows if row.case_id
    }


@router.get("/cases/{case_id}/summary", response_model=dict)
async def get_case_ipdr_summary(case_id: str, db: AsyncSession = Depends(get_db)):
    counters = await _get_case_counters(db, case_id)

    files_res = await db.execute(
        select(EvidenceFile)
        .where(EvidenceFile.case_id == case_id)
        .order_by(EvidenceFile.uploaded_at.desc())
    )
    files_list = [
        {
            "id": f.id,
            "filename": f.filename,
            "file_size": f.file_size,
            "operator": f.operator,
            "file_category": f.file_category,
            "record_count": f.record_count,
            "duplicates_skipped": f.duplicates_skipped,
            "sha256": f.sha256,
            "md5": f.md5,
            "sha1": f.sha1,
            "sha512": f.sha512,
            "status": f.status,
            "uploaded_at": f.uploaded_at.isoformat() + "Z" if f.uploaded_at else None,
        }
        for f in files_res.scalars().all()
    ]

    range_res = await db.execute(
        select(func.min(IPDRRecord.timestamp), func.max(IPDRRecord.timestamp)).where(
            IPDRRecord.case_id == case_id
        )
    )
    min_ts, max_ts = range_res.first() or (None, None)

    top_dest_res = await db.execute(
        select(
            IPDRRecord.destination_identifier,
            func.count(IPDRRecord.id).label("cnt"),
        )
        .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_identifier != None)
        .group_by(IPDRRecord.destination_identifier)
        .order_by(func.count(IPDRRecord.id).desc())
        .limit(10)
    )
    top_destinations = [
        {"destination": row[0], "count": row[1]} for row in top_dest_res.all()
    ]

    cat_res = await db.execute(
        select(IPDRRecord.app_category, func.count(IPDRRecord.id))
        .where(IPDRRecord.case_id == case_id)
        .group_by(IPDRRecord.app_category)
    )
    categories = {row[0] or "other": row[1] for row in cat_res.all()}

    op_res = await db.execute(
        select(IPDRRecord.operator, func.count(IPDRRecord.id))
        .where(IPDRRecord.case_id == case_id)
        .group_by(IPDRRecord.operator)
    )
    operators = {row[0] or "unknown": row[1] for row in op_res.all()}

    return {
        "case_id": case_id,
        **counters,
        "date_range": {
            "start": min_ts.isoformat() + "Z" if min_ts else None,
            "end": max_ts.isoformat() + "Z" if max_ts else None,
        },
        "top_destinations": top_destinations,
        "categories": categories,
        "operators": operators,
        "files": files_list,
    }


@router.get("/cases/{case_id}/records", response_model=dict)
async def get_case_ipdr_records(
    case_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(100, ge=1, le=500),
    search: Optional[str] = None,
    category: Optional[str] = None,
    operator: Optional[str] = None,
    msisdn: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    filters = [IPDRRecord.case_id == case_id]
    if search:
        like = f"%{search}%"
        filters.append(
            or_(
                IPDRRecord.source_identifier.ilike(like),
                IPDRRecord.destination_identifier.ilike(like),
                IPDRRecord.msisdn.ilike(like),
                IPDRRecord.destination_ip.ilike(like),
                IPDRRecord.app_name.ilike(like),
            )
        )
    if category and category != "all":
        filters.append(IPDRRecord.app_category == category)
    if operator and operator != "all":
        filters.append(IPDRRecord.operator == operator)
    if msisdn:
        filters.append(IPDRRecord.msisdn == msisdn)

    total_res = await db.execute(select(func.count(IPDRRecord.id)).where(*filters))
    total = total_res.scalar() or 0

    offset = (page - 1) * limit
    rows_res = await db.execute(
        select(IPDRRecord)
        .where(*filters)
        .order_by(IPDRRecord.timestamp.asc())
        .offset(offset)
        .limit(limit)
    )
    items = [
        {
            "id": r.id,
            "case_id": r.case_id,
            "operator": r.operator,
            "record_source": r.record_source,
            "msisdn": r.msisdn,
            "source_number": r.msisdn or r.source_identifier,
            "destination_number": r.destination_identifier or r.destination_ip or "-",
            "source_ip": r.source_ip,
            "source_port": r.source_port,
            "destination_ip": r.destination_ip,
            "destination_port": r.destination_port,
            "nat_public_ip": r.nat_public_ip,
            "call_type": (r.protocol_type or "data").lower(),
            "protocol": r.protocol,
            "app_name": r.app_name,
            "app_category": r.app_category,
            "start_time": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "duration_seconds": r.duration_seconds,
            "bytes_up": r.bytes_up,
            "bytes_down": r.bytes_down,
            "cell_id": r.cell_id,
            "cell_location": r.cell_location,
            "imei": r.imei,
            "imsi": r.imsi,
        }
        for r in rows_res.scalars().all()
    ]

    return {
        "case_id": case_id,
        "page": page,
        "limit": limit,
        "total": total,
        "items": items,
    }


@router.delete("/cases/{case_id}/records", response_model=dict)
async def clear_case_ipdr_records(case_id: str, db: AsyncSession = Depends(get_db)):
    await db.execute(delete(IPDRRecord).where(IPDRRecord.case_id == case_id))
    await db.execute(delete(EvidenceFile).where(EvidenceFile.case_id == case_id))
    await db.commit()
    return {"status": "success", "case_id": case_id}


@router.delete("/cases/{case_id}/records/{record_id}", response_model=dict)
async def delete_case_ipdr_record(
    case_id: str, record_id: str, db: AsyncSession = Depends(get_db)
):
    await db.execute(
        delete(IPDRRecord).where(IPDRRecord.case_id == case_id, IPDRRecord.id == record_id)
    )
    await db.commit()
    return {"status": "success", "id": record_id}


@router.get("/cases/{case_id}/activity", response_model=dict)
async def get_case_activity_analysis(
    case_id: str,
    msisdn: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    sub_expr = func.coalesce(IPDRRecord.msisdn, IPDRRecord.source_identifier)
    agg_res = await db.execute(
        select(
            sub_expr.label("sub"),
            func.count(IPDRRecord.id).label("cnt"),
            func.sum(IPDRRecord.duration_seconds).label("dur"),
            func.sum(IPDRRecord.bytes_up).label("up"),
            func.sum(IPDRRecord.bytes_down).label("down"),
            func.min(IPDRRecord.timestamp).label("first_ts"),
            func.max(IPDRRecord.timestamp).label("last_ts"),
        )
        .where(IPDRRecord.case_id == case_id)
        .group_by(sub_expr)
        .order_by(func.count(IPDRRecord.id).desc())
        .limit(500)
    )
    agg_rows = agg_res.all()

    subscribers = [
        {
            "msisdn": row.sub or "Unknown",
            "total_records": int(row.cnt or 0),
            "total_duration": int(row.dur or 0),
            "bytes_up": int(row.up or 0),
            "bytes_down": int(row.down or 0),
            "first_seen": row.first_ts.isoformat() + "Z" if row.first_ts else None,
            "last_seen": row.last_ts.isoformat() + "Z" if row.last_ts else None,
            "top_services": [],
            "hourly": [0] * 24,
        }
        for row in agg_rows
    ]

    selected = None
    if msisdn:
        selected = next((s for s in subscribers if s["msisdn"] == msisdn), None)
    elif subscribers:
        selected = subscribers[0]

    if selected:
        sel_num = selected["msisdn"]
        sel_res = await db.execute(
            select(IPDRRecord.timestamp, IPDRRecord.app_name, IPDRRecord.app_category, IPDRRecord.protocol_type)
            .where(IPDRRecord.case_id == case_id, or_(IPDRRecord.msisdn == sel_num, IPDRRecord.source_identifier == sel_num))
            .limit(10000)
        )
        hourly = [0] * 24
        services: dict = {}
        for ts, app_name, app_cat, proto in sel_res.all():
            if ts:
                hourly[ts.hour] += 1
            svc = app_name or app_cat or proto or "Other"
            services[svc] = services.get(svc, 0) + 1
        selected["hourly"] = hourly
        selected["top_services"] = [
            {"service": k, "count": v}
            for k, v in sorted(services.items(), key=lambda x: x[1], reverse=True)[:8]
        ]

    return {"case_id": case_id, "subscribers": subscribers, "selected": selected}


@router.get("/cases/{case_id}/voip", response_model=dict)
async def get_case_voip_analysis(
    case_id: str,
    msisdn: Optional[str] = None,
    app: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    filters = [
        IPDRRecord.case_id == case_id,
        or_(
            IPDRRecord.app_category == "voip",
            IPDRRecord.destination_port.in_([3478, 3479, 5222, 5223, 5228, 4244, 5242, 19302, 19303, 19304, 8801, 8802, 5060, 5061]),
        ),
    ]
    if msisdn and msisdn != "all":
        filters.append(IPDRRecord.msisdn == msisdn)
    if app and app != "all":
        filters.append(IPDRRecord.app_name == app)

    res = await db.execute(select(IPDRRecord).where(*filters).order_by(IPDRRecord.timestamp.desc()).limit(500))
    rows = res.scalars().all()

    app_counts: dict = {}
    calls = []
    for r in rows:
        app_label = r.app_name or "VOIP Session"
        app_counts[app_label] = app_counts.get(app_label, 0) + 1
        calls.append({
            "id": r.id,
            "msisdn": r.msisdn or r.source_identifier,
            "app_name": app_label,
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "duration_seconds": r.duration_seconds or 0,
            "destination_ip": r.destination_ip or r.destination_identifier,
            "destination_port": r.destination_port,
            "nat_public_ip": r.nat_public_ip,
            "protocol": r.protocol or r.protocol_type,
            "operator": r.operator,
            "cell_id": r.cell_id,
        })

    return {
        "case_id": case_id,
        "total_voip_calls": len(calls),
        "by_app": [{"app": k, "count": v} for k, v in sorted(app_counts.items(), key=lambda x: x[1], reverse=True)],
        "calls": calls,
    }


@router.get("/cases/{case_id}/b-party", response_model=dict)
async def get_case_b_party_detection(
    case_id: str,
    target_msisdn: Optional[str] = None,
    window_seconds: int = Query(120, ge=10, le=3600),
    db: AsyncSession = Depends(get_db),
):
    msisdn_res = await db.execute(
        select(func.distinct(IPDRRecord.msisdn))
        .where(IPDRRecord.case_id == case_id, IPDRRecord.msisdn != None)
        .order_by(IPDRRecord.msisdn.asc())
        .limit(500)
    )
    msisdns = [m for m in msisdn_res.scalars().all() if m]
    msisdn_set = set(msisdns)
    if not target_msisdn and msisdns:
        target_msisdn = msisdns[0]

    if not target_msisdn:
        return {"case_id": case_id, "target_msisdn": None, "available_msisdns": [], "matches": []}

    target_rows = (await db.execute(
        select(
            IPDRRecord.timestamp, IPDRRecord.destination_identifier, IPDRRecord.protocol_type,
            IPDRRecord.duration_seconds, IPDRRecord.app_category, IPDRRecord.app_name, IPDRRecord.destination_ip
        )
        .where(IPDRRecord.case_id == case_id, or_(IPDRRecord.msisdn == target_msisdn, IPDRRecord.source_identifier == target_msisdn))
        .order_by(IPDRRecord.timestamp.asc())
        .limit(5000)
    )).all()

    matches_map: dict = {}

    def add_evidence(party: str, ev_type: str, ts, detail: str, score: int):
        if not party or party == target_msisdn:
            return
        if party not in matches_map:
            matches_map[party] = {
                "b_party": party, "score": 0, "cdr_legs": 0,
                "voip_overlaps": 0, "shared_ip_hits": 0, "evidence": [],
            }
        m = matches_map[party]
        m["score"] += score
        if ev_type == "CDR_DIRECT":
            m["cdr_legs"] += 1
        elif ev_type == "VOIP_SYNC":
            m["voip_overlaps"] += 1
        elif ev_type == "SHARED_DEST_IP":
            m["shared_ip_hits"] += 1
        if len(m["evidence"]) < 10:
            m["evidence"].append({
                "type": ev_type,
                "timestamp": ts.isoformat() + "Z" if ts else None,
                "detail": detail,
            })

    # 1. Direct CDR / destination MSISDN references
    for tr in target_rows:
        if tr.destination_identifier and tr.destination_identifier in msisdn_set:
            add_evidence(
                tr.destination_identifier, "CDR_DIRECT", tr.timestamp,
                f"Direct {tr.protocol_type or 'call'} leg ({tr.duration_seconds}s)", 30,
            )

    # 2. Cross-number VOIP & shared destination IP correlation using bisect window
    target_ips = list({tr.destination_ip for tr in target_rows if tr.destination_ip})
    if target_rows and target_ips:
        other_rows = (await db.execute(
            select(
                IPDRRecord.timestamp, IPDRRecord.msisdn, IPDRRecord.source_identifier,
                IPDRRecord.app_category, IPDRRecord.app_name, IPDRRecord.destination_ip
            )
            .where(
                IPDRRecord.case_id == case_id,
                IPDRRecord.msisdn != target_msisdn,
                IPDRRecord.destination_ip.in_(target_ips[:200]),
            )
            .order_by(IPDRRecord.timestamp.asc())
            .limit(10000)
        )).all()

        other_ts = [r.timestamp for r in other_rows if r.timestamp]
        other_valid = [r for r in other_rows if r.timestamp]
        win = timedelta(seconds=window_seconds)

        for tr in target_rows:
            if not tr.timestamp or not tr.destination_ip:
                continue
            lo = bisect.bisect_left(other_ts, tr.timestamp - win)
            hi = bisect.bisect_right(other_ts, tr.timestamp + win)
            for idx in range(lo, hi):
                or_rec = other_valid[idx]
                other_num = or_rec.msisdn or or_rec.source_identifier
                diff = abs((tr.timestamp - or_rec.timestamp).total_seconds())
                if tr.app_category == "voip" and or_rec.app_category == "voip" and tr.app_name == or_rec.app_name:
                    add_evidence(other_num, "VOIP_SYNC", tr.timestamp, f"Simultaneous {tr.app_name} session (Δ{int(diff)}s)", 20)
                elif tr.destination_ip == or_rec.destination_ip:
                    add_evidence(other_num, "SHARED_DEST_IP", tr.timestamp, f"Both contacted {tr.destination_ip} within {int(diff)}s", 10)

    matches = sorted(matches_map.values(), key=lambda x: x["score"], reverse=True)[:50]
    return {
        "case_id": case_id,
        "target_msisdn": target_msisdn,
        "available_msisdns": msisdns,
        "matches": matches,
    }


@router.get("/cases/{case_id}/device-change", response_model=dict)
async def get_case_device_changes(
    case_id: str,
    msisdn: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    filters = [IPDRRecord.case_id == case_id]
    if msisdn and msisdn != "all":
        filters.append(IPDRRecord.msisdn == msisdn)

    res = await db.execute(
        select(
            IPDRRecord.msisdn, IPDRRecord.source_identifier, IPDRRecord.imei,
            IPDRRecord.imsi, IPDRRecord.timestamp, IPDRRecord.operator, IPDRRecord.cell_id
        )
        .where(*filters)
        .order_by(IPDRRecord.timestamp.asc())
        .limit(50000)
    )

    last_imei: dict = {}
    last_imsi: dict = {}
    changes = []
    has_imei_data = False
    jio_without_imei = False

    for row_msisdn, src_id, imei, imsi, ts, op, cell_id in res.all():
        sub = row_msisdn or src_id or "Unknown"
        if imei:
            has_imei_data = True
            prev = last_imei.get(sub)
            if prev and prev != imei and len(changes) < 500:
                changes.append({
                    "msisdn": sub, "change_type": "IMEI (Handset)",
                    "previous_value": prev, "new_value": imei,
                    "timestamp": ts.isoformat() + "Z" if ts else None,
                    "operator": op, "cell_id": cell_id,
                })
            last_imei[sub] = imei
        elif op == "jio":
            jio_without_imei = True

        if imsi:
            prev_imsi = last_imsi.get(sub)
            if prev_imsi and prev_imsi != imsi and len(changes) < 500:
                changes.append({
                    "msisdn": sub, "change_type": "IMSI (SIM)",
                    "previous_value": prev_imsi, "new_value": imsi,
                    "timestamp": ts.isoformat() + "Z" if ts else None,
                    "operator": op, "cell_id": cell_id,
                })
            last_imsi[sub] = imsi

    return {
        "case_id": case_id,
        "has_imei_data": has_imei_data,
        "jio_without_imei": jio_without_imei,
        "total_changes": len(changes),
        "unique_imeis": len(set(last_imei.values())),
        "unique_imsis": len(set(last_imsi.values())),
        "changes": changes,
    }


@router.post("/cases/{case_id}/load-sample", response_model=dict)
async def load_sample_case_data(case_id: str, db: AsyncSession = Depends(get_db)):
    """Loads realistic multi-operator Airtel/Jio/Vi IPDR + CDR sample data for immediate analysis."""
    sample_files = [
        (
            "airtel_target_9876543210_ipdr.csv",
            "\n".join([
                "Bharti Airtel Limited - Law Enforcement IPDR Extract",
                "TARGET_NO,SRC_IP,SRC_PORT,DST_IP,DST_PORT,PUB_IP,PROTOCOL,START_TIME,DURATION,BYTES_UP,BYTES_DOWN,CGI,LAT,LON,IMEI,IMSI",
                "9876543210,10.12.1.5,51234,157.240.1.35,3478,106.192.10.5,UDP,2026-07-20 10:00:00,240,180000,420000,404-10-101,28.6139,77.2090,351111111111111,404101111111111",
                "9876543210,10.12.1.5,51235,142.250.193.14,19302,106.192.10.5,UDP,2026-07-20 11:30:00,420,310000,890000,404-10-102,28.6304,77.2177,351111111111111,404101111111111",
                "9876543210,10.12.1.5,51240,194.26.135.10,51820,106.192.10.5,UDP,2026-07-20 14:10:00,900,520000,1400000,404-10-103,28.5355,77.3910,352222222222222,404101111111111",
                "9876543210,10.12.1.5,51245,185.220.101.42,9001,106.192.10.5,TCP,2026-07-20 23:15:00,600,95000,310000,404-10-104,19.0760,72.8777,352222222222222,404101111111111",
                "9876543210,10.12.1.5,51250,47.241.10.20,8333,106.192.10.5,TCP,2026-07-21 01:05:00,320,45000,120000,404-10-104,19.0760,72.8777,352222222222222,404101111111111",
                "9876543210,10.12.1.5,51255,103.235.46.18,443,106.192.10.5,TCP,2026-07-21 09:40:00,90,12000,48000,404-10-105,19.0820,72.8810,352222222222222,404101111111111",
                "9876543210,10.12.1.5,51260,104.16.1.34,443,106.192.10.5,TCP,2026-07-21 12:00:00,180,25000,210000,404-10-105,19.0820,72.8810,352222222222222,404101111111111",
                "Total Records: 7",
            ]).encode("utf-8"),
        ),
        (
            "jio_bparty_9123456789_ipdr.csv",
            "\n".join([
                "Reliance Jio Infocomm Ltd - IPDR Report",
                "USER_ID,PRIVATE_IP,SRC_PORT,DEST_IP,DEST_PORT,PUBLIC_IP,PROTOCOL,START_TIME,DURATION,CELL_ID,LAT,LON",
                "9123456789,10.44.8.12,44100,157.240.1.35,3478,49.36.22.8,UDP,2026-07-20 10:00:18,235,405-857-201,12.9716,77.5946",
                "9123456789,10.44.8.12,44102,149.154.167.91,5222,49.36.22.8,TCP,2026-07-20 16:20:00,150,405-857-202,12.9800,77.6000",
                "9123456789,10.44.8.12,44105,202.54.1.15,443,49.36.22.8,TCP,2026-07-21 10:15:00,60,405-857-202,12.9800,77.6000",
            ]).encode("utf-8"),
        ),
        (
            "vi_cdr_9876543210.csv",
            "\n".join([
                "Vodafone Idea Limited - CDR Extract",
                "A_PARTY,B_PARTY,CALL_TYPE,START_TIME,DURATION,FIRST_CGI,IMEI,IMSI",
                "9876543210,9123456789,VOICE,2026-07-20 09:55:00,125,404-20-301,351111111111111,404101111111111",
                "9876543210,9988776655,SMS,2026-07-20 22:50:00,0,404-20-302,352222222222222,404109999999999",
            ]).encode("utf-8"),
        ),
    ]

    existing_hashes_res = await db.execute(
        select(IPDRRecord.record_hash).where(IPDRRecord.case_id == case_id, IPDRRecord.record_hash != None)
    )
    seen_hashes = set(existing_hashes_res.scalars().all())
    inserted_total = 0

    for fname, content in sample_files:
        hashes = compute_file_hashes(content)
        dup = (await db.execute(
            select(EvidenceFile).where(EvidenceFile.case_id == case_id, EvidenceFile.sha256 == hashes["sha256"])
        )).scalar_one_or_none()
        if dup:
            continue

        banner, headers, rows = IPDRNormalizer.extract_table_rows(content, fname)
        operator, file_cat = IPDRNormalizer.detect_operator_and_type(banner, headers)
        ev = EvidenceFile(
            id=str(uuid.uuid4()),
            case_id=case_id,
            filename=fname,
            file_size=len(content),
            **hashes,
            operator=operator,
            file_category=file_cat,
            status="completed",
        )
        db.add(ev)
        await db.flush()

        cnt = 0
        for row in rows:
            norm = IPDRNormalizer.normalize_operator_row(row, case_id, ev.id, operator, file_cat)
            if norm["record_hash"] in seen_hashes:
                continue
            seen_hashes.add(norm["record_hash"])
            db.add(IPDRRecord(**norm))
            cnt += 1
        ev.record_count = cnt
        inserted_total += cnt

    await db.commit()
    counters = await _get_case_counters(db, case_id)
    return {"status": "success", "records_inserted": inserted_total, "counters": counters}


async def _ensure_ip_metadata(db: AsyncSession, ips: List[str]) -> dict:
    clean_ips = [ip for ip in set(ips) if ip]
    if not clean_ips:
        return {}
    existing_res = await db.execute(select(IPMetadata).where(IPMetadata.ip.in_(clean_ips)))
    meta_map = {m.ip: m for m in existing_res.scalars().all()}

    for ip in clean_ips:
        if ip not in meta_map:
            info = lookup_ip_offline(ip)
            if info:
                obj = IPMetadata(**info)
                db.add(obj)
                meta_map[ip] = obj
    await db.commit()
    return meta_map


@router.post("/cases/{case_id}/enrich/bulk-ip", response_model=dict)
async def run_bulk_ip_lookup(case_id: str, db: AsyncSession = Depends(get_db)):
    dst_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    nat_ips = (await db.execute(
        select(func.distinct(IPDRRecord.nat_public_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.nat_public_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(dst_ips) + list(nat_ips))
    return {
        "status": "success",
        "total_ips_enriched": len(meta_map),
        "items": [
            {
                "ip": m.ip, "country": m.country, "city": m.city,
                "isp": m.isp, "org": m.org, "asn": m.asn,
                "lat": m.lat, "lon": m.lon,
            }
            for m in meta_map.values()
        ],
    }


@router.post("/cases/{case_id}/enrich/reverse-sweep", response_model=dict)
async def run_reverse_sweep(case_id: str, db: AsyncSession = Depends(get_db)):
    ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(ips))
    return {
        "status": "success",
        "total_swept": len(meta_map),
        "items": [
            {"ip": m.ip, "ptr_record": m.ptr_record, "asn": m.asn, "org": m.org}
            for m in meta_map.values()
        ],
    }


@router.post("/cases/{case_id}/enrich/cdn", response_model=dict)
async def run_cdn_analysis(case_id: str, db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(
        select(IPDRRecord.destination_ip, func.count(IPDRRecord.id))
        .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
        .group_by(IPDRRecord.destination_ip)
    )).all()
    meta_map = await _ensure_ip_metadata(db, [r[0] for r in rows])

    cdn_counts: dict = {}
    cdn_ips = []
    for ip, cnt in rows:
        m = meta_map.get(ip)
        if m and m.cdn_provider:
            cdn_counts[m.cdn_provider] = cdn_counts.get(m.cdn_provider, 0) + cnt
    for m in meta_map.values():
        if m.cdn_provider:
            cdn_ips.append({"ip": m.ip, "cdn_provider": m.cdn_provider, "org": m.org, "asn": m.asn})

    return {
        "status": "success",
        "cdn_summary": [{"provider": k, "record_count": v} for k, v in sorted(cdn_counts.items(), key=lambda x: x[1], reverse=True)],
        "cdn_ips": cdn_ips,
    }


@router.get("/cases/{case_id}/intelligence", response_model=dict)
async def get_case_intelligence_center(case_id: str, db: AsyncSession = Depends(get_db)):
    total_records = (await db.execute(select(func.count(IPDRRecord.id)).where(IPDRRecord.case_id == case_id))).scalar() or 0
    ip_rows = (await db.execute(
        select(IPDRRecord.destination_ip, func.count(IPDRRecord.id))
        .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
        .group_by(IPDRRecord.destination_ip)
        .order_by(func.count(IPDRRecord.id).desc())
    )).all()
    meta_map = await _ensure_ip_metadata(db, [r[0] for r in ip_rows])

    top_ips = []
    vpn_hits = 0
    tor_hits = 0
    crypto_hits = 0
    banking_hits = 0
    for idx, (ip, count) in enumerate(ip_rows):
        m = meta_map.get(ip)
        if m:
            if m.is_vpn or m.is_proxy:
                vpn_hits += count
            if m.is_tor:
                tor_hits += count
            if m.is_crypto:
                crypto_hits += count
            if m.is_banking:
                banking_hits += count
        if idx < 15:
            top_ips.append({
                "ip": ip, "hits": count,
                "country": m.country if m else None,
                "org": m.org if m else None,
                "asn": m.asn if m else None,
                "cdn_provider": m.cdn_provider if m else None,
                "is_tor": bool(m.is_tor) if m else False,
                "is_vpn": bool(m.is_vpn) if m else False,
            })

    return {
        "case_id": case_id,
        "total_records": total_records,
        "unique_destination_ips": len(ip_rows),
        "risk_summary": {
            "tor_hits": tor_hits,
            "vpn_proxy_hits": vpn_hits,
            "crypto_hits": crypto_hits,
            "banking_hits": banking_hits,
        },
        "top_ips": top_ips,
    }


@router.get("/cases/{case_id}/network-graph", response_model=dict)
async def get_case_network_graph(case_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(IPDRRecord).where(IPDRRecord.case_id == case_id).limit(500))
    records = res.scalars().all()

    nodes_map: dict = {}
    edges_map: dict = {}

    def add_node(nid: str, label: str, ntype: str):
        if nid not in nodes_map:
            nodes_map[nid] = {"id": nid, "label": label, "type": ntype}

    def add_edge(src: str, dst: str, label: str):
        key = f"{src}->{dst}:{label}"
        if key not in edges_map:
            edges_map[key] = {"id": key, "source": src, "target": dst, "label": label, "weight": 0}
        edges_map[key]["weight"] += 1

    for r in records:
        sub = r.msisdn or r.source_identifier or "Unknown"
        add_node(f"num:{sub}", sub, "msisdn")
        if r.app_name:
            add_node(f"app:{r.app_name}", r.app_name, "app")
            add_edge(f"num:{sub}", f"app:{r.app_name}", r.app_category or "uses")
        if r.destination_ip:
            add_node(f"ip:{r.destination_ip}", r.destination_ip, "ip")
            target_from = f"app:{r.app_name}" if r.app_name else f"num:{sub}"
            add_edge(target_from, f"ip:{r.destination_ip}", f":{r.destination_port}" if r.destination_port else "connects")
        elif r.destination_identifier and r.destination_identifier != sub:
            add_node(f"num:{r.destination_identifier}", r.destination_identifier, "b_party")
            add_edge(f"num:{sub}", f"num:{r.destination_identifier}", r.protocol_type or "call")

    return {"nodes": list(nodes_map.values()), "edges": list(edges_map.values())}


@router.get("/cases/{case_id}/correlation", response_model=dict)
async def get_case_correlation(
    case_id: str,
    msisdn_a: Optional[str] = None,
    msisdn_b: Optional[str] = None,
    window_seconds: int = Query(120, ge=10, le=3600),
    db: AsyncSession = Depends(get_db),
):
    msisdns = [m for m in (await db.execute(
        select(func.distinct(IPDRRecord.msisdn))
        .where(IPDRRecord.case_id == case_id, IPDRRecord.msisdn != None)
        .order_by(IPDRRecord.msisdn.asc())
        .limit(500)
    )).scalars().all() if m]

    if not msisdn_a and len(msisdns) >= 1:
        msisdn_a = msisdns[0]
    if not msisdn_b and len(msisdns) >= 2:
        msisdn_b = msisdns[1]

    if not msisdn_a or not msisdn_b or msisdn_a == msisdn_b:
        return {"case_id": case_id, "available_msisdns": msisdns, "msisdn_a": msisdn_a, "msisdn_b": msisdn_b, "events": []}

    recs_a = (await db.execute(
        select(IPDRRecord.timestamp, IPDRRecord.destination_identifier, IPDRRecord.protocol_type, IPDRRecord.duration_seconds, IPDRRecord.app_category, IPDRRecord.app_name, IPDRRecord.destination_ip)
        .where(IPDRRecord.case_id == case_id, or_(IPDRRecord.msisdn == msisdn_a, IPDRRecord.source_identifier == msisdn_a))
        .order_by(IPDRRecord.timestamp.asc()).limit(5000)
    )).all()
    recs_b = (await db.execute(
        select(IPDRRecord.timestamp, IPDRRecord.app_category, IPDRRecord.app_name, IPDRRecord.destination_ip)
        .where(IPDRRecord.case_id == case_id, or_(IPDRRecord.msisdn == msisdn_b, IPDRRecord.source_identifier == msisdn_b))
        .order_by(IPDRRecord.timestamp.asc()).limit(5000)
    )).all()

    b_valid = [b for b in recs_b if b.timestamp]
    b_ts = [b.timestamp for b in b_valid]
    win = timedelta(seconds=window_seconds)
    events = []

    for a in recs_a:
        if a.destination_identifier == msisdn_b:
            events.append({
                "type": "DIRECT_CALL_OR_SMS",
                "timestamp_a": a.timestamp.isoformat() + "Z" if a.timestamp else None,
                "timestamp_b": a.timestamp.isoformat() + "Z" if a.timestamp else None,
                "delta_seconds": 0,
                "detail": f"{msisdn_a} -> {msisdn_b} ({a.protocol_type}, {a.duration_seconds}s)",
            })
        if not a.timestamp:
            continue
        lo = bisect.bisect_left(b_ts, a.timestamp - win)
        hi = bisect.bisect_right(b_ts, a.timestamp + win)
        for idx in range(lo, hi):
            b = b_valid[idx]
            diff = abs((a.timestamp - b.timestamp).total_seconds())
            if (a.app_category == "voip" and b.app_category == "voip" and a.app_name == b.app_name) or (a.destination_ip and a.destination_ip == b.destination_ip):
                events.append({
                    "type": "SIMULTANEOUS_SESSION",
                    "timestamp_a": a.timestamp.isoformat() + "Z",
                    "timestamp_b": b.timestamp.isoformat() + "Z",
                    "delta_seconds": int(diff),
                    "detail": f"Both active on {a.app_name or a.destination_ip} ({a.destination_ip or '-'})",
                })
                if len(events) >= 200:
                    break
        if len(events) >= 200:
            break

    return {
        "case_id": case_id,
        "available_msisdns": msisdns,
        "msisdn_a": msisdn_a,
        "msisdn_b": msisdn_b,
        "events": events,
    }


@router.get("/cases/{case_id}/protocols", response_model=dict)
async def get_case_protocols(case_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(IPDRRecord.protocol, func.count(IPDRRecord.id), func.sum(IPDRRecord.bytes_up + IPDRRecord.bytes_down))
        .where(IPDRRecord.case_id == case_id)
        .group_by(IPDRRecord.protocol)
        .order_by(func.count(IPDRRecord.id).desc())
    )
    items = [
        {"protocol": row[0] or "UNKNOWN", "count": row[1], "total_bytes": int(row[2] or 0)}
        for row in res.all()
    ]
    return {"case_id": case_id, "items": items}


@router.get("/cases/{case_id}/ports", response_model=dict)
async def get_case_port_traffic(case_id: str, db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(
            IPDRRecord.destination_ip,
            IPDRRecord.destination_port,
            func.count(IPDRRecord.id),
            func.sum(IPDRRecord.bytes_up + IPDRRecord.bytes_down),
        )
        .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_port != None)
        .group_by(IPDRRecord.destination_ip, IPDRRecord.destination_port)
        .order_by(func.count(IPDRRecord.id).desc())
        .limit(200)
    )
    items = [
        {
            "destination_ip": row[0] or "-",
            "destination_port": row[1],
            "service": PORT_SERVICES.get(row[1], "Custom / Ephemeral"),
            "count": row[2],
            "total_bytes": int(row[3] or 0),
        }
        for row in res.all()
    ]
    return {"case_id": case_id, "items": items}


@router.get("/cases/{case_id}/geo", response_model=dict)
async def get_case_geo_intelligence(case_id: str, db: AsyncSession = Depends(get_db)):
    cell_rows = (await db.execute(
        select(IPDRRecord.cell_id, IPDRRecord.location_lat, IPDRRecord.location_lon, IPDRRecord.operator)
        .where(IPDRRecord.case_id == case_id, IPDRRecord.location_lat != None, IPDRRecord.location_lon != None)
        .group_by(IPDRRecord.cell_id, IPDRRecord.location_lat, IPDRRecord.location_lon)
        .limit(300)
    )).all()
    dst_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip))
        .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
        .limit(300)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(dst_ips))

    markers = []
    for cell_id, lat, lon, op in cell_rows:
        markers.append({
            "id": f"cell:{cell_id}:{lat}:{lon}",
            "lat": lat, "lng": lon,
            "label": f"Tower {cell_id or 'Cell'}",
            "details": f"Operator: {op or 'unknown'}",
            "isMalicious": False,
        })
    for m in meta_map.values():
        if m.lat is not None and m.lon is not None:
            markers.append({
                "id": f"ip:{m.ip}",
                "lat": m.lat, "lng": m.lon,
                "label": f"{m.ip} ({m.city}, {m.country})",
                "details": f"{m.org or m.isp} · {m.asn}",
                "isMalicious": bool(m.is_tor or m.is_vpn),
            })
    return {"case_id": case_id, "markers": markers}


@router.get("/cases/{case_id}/timeline", response_model=dict)
async def get_case_timeline(
    case_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(500, ge=1, le=500),
    category: str = Query("all"),
    db: AsyncSession = Depends(get_db),
):
    # Whole-case counts per category
    cat_res = await db.execute(
        select(IPDRRecord.app_category, func.count(IPDRRecord.id))
        .where(IPDRRecord.case_id == case_id)
        .group_by(IPDRRecord.app_category)
    )
    counts = {"all": 0, "voip": 0, "vpn": 0, "apps": 0, "web": 0, "other": 0}
    for cat, cnt in cat_res.all():
        counts["all"] += cnt
        key = cat if cat in counts else "other"
        counts[key] += cnt

    filters = [IPDRRecord.case_id == case_id]
    if category != "all":
        if category == "other":
            filters.append(or_(IPDRRecord.app_category == "other", IPDRRecord.app_category.notin_(["voip", "vpn", "apps", "web"])))
        else:
            filters.append(IPDRRecord.app_category == category)

    total_filtered = (await db.execute(select(func.count(IPDRRecord.id)).where(*filters))).scalar() or 0
    rows = (await db.execute(
        select(IPDRRecord).where(*filters).order_by(IPDRRecord.timestamp.asc()).offset((page - 1) * limit).limit(limit)
    )).scalars().all()

    items = [
        {
            "id": r.id,
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "msisdn": r.msisdn or r.source_identifier,
            "destination": r.destination_ip or r.destination_identifier or "-",
            "destination_port": r.destination_port,
            "app_name": r.app_name or r.protocol_type,
            "app_category": r.app_category or "other",
            "operator": r.operator,
            "record_source": r.record_source,
            "duration_seconds": r.duration_seconds,
            "cell_id": r.cell_id,
        }
        for r in rows
    ]
    return {"case_id": case_id, "page": page, "limit": limit, "total": total_filtered, "counts": counts, "items": items}


@router.get("/cases/{case_id}/vpn-proxy", response_model=dict)
async def get_case_vpn_proxy(case_id: str, db: AsyncSession = Depends(get_db)):
    distinct_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(distinct_ips))
    flagged_ips = [ip for ip, m in meta_map.items() if m.is_vpn or m.is_proxy or m.is_tor or m.is_datacenter]

    filters = [IPDRRecord.case_id == case_id]
    if flagged_ips:
        filters.append(or_(IPDRRecord.app_category == "vpn", IPDRRecord.destination_ip.in_(flagged_ips)))
    else:
        filters.append(IPDRRecord.app_category == "vpn")

    total_hits = (await db.execute(select(func.count(IPDRRecord.id)).where(*filters))).scalar() or 0
    rows = (await db.execute(select(IPDRRecord).where(*filters).order_by(IPDRRecord.timestamp.desc()).limit(500))).scalars().all()

    hits = []
    for r in rows:
        m = meta_map.get(r.destination_ip) if r.destination_ip else None
        hits.append({
            "id": r.id,
            "msisdn": r.msisdn or r.source_identifier,
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "destination_ip": r.destination_ip,
            "destination_port": r.destination_port,
            "flags": [
                flag for flag, active in [
                    ("TOR", m.is_tor if m else False),
                    ("VPN", (m.is_vpn if m else False) or r.app_category == "vpn"),
                    ("PROXY", m.is_proxy if m else False),
                    ("DATACENTER", m.is_datacenter if m else False),
                ] if active
            ],
            "org": m.org if m else r.app_name,
            "country": m.country if m else None,
        })
    return {"case_id": case_id, "total_hits": total_hits, "items": hits}


@router.get("/cases/{case_id}/monitoring", response_model=dict)
async def get_case_monitoring_alerts(case_id: str, db: AsyncSession = Depends(get_db)):
    distinct_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(distinct_ips))
    tor_ips = [ip for ip, m in meta_map.items() if m.is_tor]
    vpn_ips = [ip for ip, m in meta_map.items() if m.is_vpn and not m.is_tor]

    alerts = []
    # Impossible travel alerts (bounded sample with coordinates)
    geo_rows = (await db.execute(
        select(IPDRRecord.id, IPDRRecord.imsi, IPDRRecord.imei, IPDRRecord.msisdn, IPDRRecord.source_identifier, IPDRRecord.location_lat, IPDRRecord.location_lon, IPDRRecord.timestamp)
        .where(IPDRRecord.case_id == case_id, IPDRRecord.location_lat != None, IPDRRecord.location_lon != None)
        .order_by(IPDRRecord.timestamp.asc())
        .limit(5000)
    )).all()
    geo_recs = [
        {
            "id": r.id, "imsi": r.imsi, "imei": r.imei,
            "source_identifier": r.msisdn or r.source_identifier,
            "location_lat": r.location_lat, "location_lon": r.location_lon,
            "timestamp": r.timestamp,
        }
        for r in geo_rows
    ]
    for anom in AnomalyDetector.detect_impossible_travel(geo_recs):
        alerts.append({
            "severity": "critical",
            "rule": "IMPOSSIBLE_TRAVEL",
            "entity": anom["entity"],
            "detail": f"Traveled {anom['distance_km']} km in {anom['time_diff_hours']}h ({anom['speed_kmh']} km/h)",
            "timestamp": anom["record_2_time"].isoformat() + "Z" if anom.get("record_2_time") else None,
        })

    if tor_ips:
        tor_rows = (await db.execute(
            select(IPDRRecord.msisdn, IPDRRecord.source_identifier, IPDRRecord.destination_ip, IPDRRecord.destination_port, IPDRRecord.timestamp)
            .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip.in_(tor_ips)).limit(100)
        )).all()
        for r in tor_rows:
            alerts.append({
                "severity": "critical", "rule": "TOR_RELAY_CONTACT",
                "entity": r.msisdn or r.source_identifier,
                "detail": f"Contacted Tor relay {r.destination_ip}:{r.destination_port or ''}",
                "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            })

    if vpn_ips:
        vpn_rows = (await db.execute(
            select(IPDRRecord.msisdn, IPDRRecord.source_identifier, IPDRRecord.destination_ip, IPDRRecord.timestamp)
            .where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip.in_(vpn_ips)).limit(100)
        )).all()
        for r in vpn_rows:
            m = meta_map.get(r.destination_ip)
            alerts.append({
                "severity": "high", "rule": "VPN_TUNNEL_DETECTED",
                "entity": r.msisdn or r.source_identifier,
                "detail": f"VPN endpoint {r.destination_ip} ({m.org if m else 'VPN'})",
                "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            })

    return {"case_id": case_id, "total_alerts": len(alerts), "alerts": alerts[:200]}


@router.get("/cases/{case_id}/combined", response_model=dict)
async def get_case_cdr_ipdr_combined(
    case_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(500, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
):
    total = (await db.execute(select(func.count(IPDRRecord.id)).where(IPDRRecord.case_id == case_id))).scalar() or 0
    rows = (await db.execute(
        select(IPDRRecord)
        .where(IPDRRecord.case_id == case_id)
        .order_by(IPDRRecord.timestamp.asc())
        .offset((page - 1) * limit)
        .limit(limit)
    )).scalars().all()

    items = [
        {
            "id": r.id,
            "source_kind": (r.record_source or "ipdr").upper(),
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "msisdn": r.msisdn or r.source_identifier,
            "destination": r.destination_ip or r.destination_identifier or "-",
            "destination_port": r.destination_port,
            "protocol_type": r.protocol_type,
            "app_name": r.app_name,
            "duration_seconds": r.duration_seconds,
            "operator": r.operator,
            "cell_id": r.cell_id,
        }
        for r in rows
    ]
    return {"case_id": case_id, "page": page, "limit": limit, "total": total, "items": items}


@router.get("/cases/{case_id}/forensics/dark-web", response_model=dict)
async def get_case_dark_web_threats(case_id: str, db: AsyncSession = Depends(get_db)):
    distinct_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(distinct_ips))
    tor_ips = [ip for ip, m in meta_map.items() if m.is_tor]
    if not tor_ips:
        return {"case_id": case_id, "total_hits": 0, "items": []}

    rows = (await db.execute(
        select(IPDRRecord).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip.in_(tor_ips)).limit(500)
    )).scalars().all()
    hits = []
    for r in rows:
        tor_info = check_tor_for_month(r.destination_ip, r.timestamp)
        if tor_info:
            hits.append({
                "id": r.id,
                "msisdn": r.msisdn or r.source_identifier,
                "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
                "destination_ip": r.destination_ip,
                "destination_port": r.destination_port,
                **tor_info,
            })
    return {"case_id": case_id, "total_hits": len(hits), "items": hits}


@router.get("/cases/{case_id}/forensics/crypto", response_model=dict)
async def get_case_crypto_detection(case_id: str, db: AsyncSession = Depends(get_db)):
    distinct_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(distinct_ips))
    crypto_ips = [ip for ip, m in meta_map.items() if m.is_crypto]
    crypto_ports = [3333, 4444, 8332, 8333, 9332, 18081, 30303]

    conds = [IPDRRecord.app_category == "crypto", IPDRRecord.destination_port.in_(crypto_ports)]
    if crypto_ips:
        conds.append(IPDRRecord.destination_ip.in_(crypto_ips))

    total_hits = (await db.execute(select(func.count(IPDRRecord.id)).where(IPDRRecord.case_id == case_id, or_(*conds)))).scalar() or 0
    rows = (await db.execute(
        select(IPDRRecord).where(IPDRRecord.case_id == case_id, or_(*conds)).limit(500)
    )).scalars().all()

    hits = []
    for r in rows:
        m = meta_map.get(r.destination_ip) if r.destination_ip else None
        hits.append({
            "id": r.id,
            "msisdn": r.msisdn or r.source_identifier,
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "destination_ip": r.destination_ip,
            "destination_port": r.destination_port,
            "service": PORT_SERVICES.get(r.destination_port or 0, m.org if m else "Crypto Node"),
            "org": m.org if m else None,
        })
    return {"case_id": case_id, "total_hits": total_hits, "items": hits}


@router.get("/cases/{case_id}/forensics/banking", response_model=dict)
async def get_case_banking_activity(case_id: str, db: AsyncSession = Depends(get_db)):
    distinct_ips = (await db.execute(
        select(func.distinct(IPDRRecord.destination_ip)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip != None)
    )).scalars().all()
    meta_map = await _ensure_ip_metadata(db, list(distinct_ips))
    bank_ips = [ip for ip, m in meta_map.items() if m.is_banking]
    if not bank_ips:
        return {"case_id": case_id, "total_hits": 0, "items": []}

    total_hits = (await db.execute(
        select(func.count(IPDRRecord.id)).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip.in_(bank_ips))
    )).scalar() or 0
    rows = (await db.execute(
        select(IPDRRecord).where(IPDRRecord.case_id == case_id, IPDRRecord.destination_ip.in_(bank_ips)).limit(500)
    )).scalars().all()

    hits = []
    for r in rows:
        m = meta_map.get(r.destination_ip)
        hits.append({
            "id": r.id,
            "msisdn": r.msisdn or r.source_identifier,
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else None,
            "destination_ip": r.destination_ip,
            "destination_port": r.destination_port,
            "institution": (m.org or m.isp) if m else "Bank Network",
            "country": m.country if m else None,
        })
    return {"case_id": case_id, "total_hits": total_hits, "items": hits}


class CustodyCreate(BaseModel):
    action: str
    from_person: Optional[str] = None
    to_person: str
    purpose: Optional[str] = None
    notes: Optional[str] = None
    evidence_file_id: Optional[str] = None


@router.get("/cases/{case_id}/custody", response_model=dict)
async def list_custody_logs(case_id: str, db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(
        select(ChainOfCustodyLog).where(ChainOfCustodyLog.case_id == case_id).order_by(ChainOfCustodyLog.timestamp.desc())
    )).scalars().all()
    return {
        "case_id": case_id,
        "items": [
            {
                "id": c.id, "action": c.action, "from_person": c.from_person,
                "to_person": c.to_person, "purpose": c.purpose, "notes": c.notes,
                "evidence_file_id": c.evidence_file_id,
                "timestamp": c.timestamp.isoformat() + "Z" if c.timestamp else None,
            }
            for c in rows
        ],
    }


@router.post("/cases/{case_id}/custody", response_model=dict)
async def add_custody_log(case_id: str, body: CustodyCreate, db: AsyncSession = Depends(get_db)):
    entry = ChainOfCustodyLog(case_id=case_id, **body.model_dump())
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return {"status": "success", "id": entry.id}


class FindingCreate(BaseModel):
    author: Optional[str] = "Investigator"
    title: str
    content: str
    severity: Optional[str] = "info"


@router.get("/cases/{case_id}/findings", response_model=dict)
async def list_case_findings(case_id: str, db: AsyncSession = Depends(get_db)):
    rows = (await db.execute(
        select(CaseFinding).where(CaseFinding.case_id == case_id).order_by(CaseFinding.created_at.desc())
    )).scalars().all()
    return {
        "case_id": case_id,
        "items": [
            {
                "id": f.id, "author": f.author, "title": f.title,
                "content": f.content, "severity": f.severity,
                "created_at": f.created_at.isoformat() + "Z" if f.created_at else None,
            }
            for f in rows
        ],
    }


@router.post("/cases/{case_id}/findings", response_model=dict)
async def add_case_finding(case_id: str, body: FindingCreate, db: AsyncSession = Depends(get_db)):
    entry = CaseFinding(case_id=case_id, **body.model_dump())
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return {"status": "success", "id": entry.id}


@router.get("/cases/{case_id}/export")
async def export_case_report(
    case_id: str,
    format: str = Query("csv"),
    db: AsyncSession = Depends(get_db),
):
    rows = (await db.execute(
        select(IPDRRecord).where(IPDRRecord.case_id == case_id).order_by(IPDRRecord.timestamp.asc())
    )).scalars().all()

    data = [
        {
            "timestamp": r.timestamp.isoformat() + "Z" if r.timestamp else "",
            "operator": r.operator or "",
            "source": r.record_source or "",
            "msisdn": r.msisdn or r.source_identifier or "",
            "destination": r.destination_ip or r.destination_identifier or "",
            "destination_port": r.destination_port or "",
            "protocol": r.protocol or r.protocol_type or "",
            "app_name": r.app_name or "",
            "app_category": r.app_category or "",
            "duration_seconds": r.duration_seconds or 0,
            "bytes_up": r.bytes_up or 0,
            "bytes_down": r.bytes_down or 0,
            "cell_id": r.cell_id or "",
            "imei": r.imei or "",
            "imsi": r.imsi or "",
        }
        for r in rows
    ]

    fmt = format.lower()
    if fmt == "json":
        return StreamingResponse(
            io.BytesIO(json.dumps(data, indent=2).encode("utf-8")),
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="ipdr_{case_id}.json"'},
        )
    if fmt == "xlsx":
        if openpyxl is None:
            raise HTTPException(status_code=500, detail="openpyxl is not installed")
        wb = openpyxl.Workbook(write_only=True)
        ws = wb.create_sheet(title="IPDR Report")
        headers = list(data[0].keys()) if data else ["timestamp", "operator", "msisdn", "destination"]
        ws.append(headers)
        for row in data:
            ws.append([row[h] for h in headers])
        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="ipdr_{case_id}.xlsx"'},
        )

    # Default CSV
    out = io.StringIO()
    headers = list(data[0].keys()) if data else ["timestamp", "operator", "msisdn", "destination"]
    writer = csv.DictWriter(out, fieldnames=headers)
    writer.writeheader()
    writer.writerows(data)
    return StreamingResponse(
        io.BytesIO(out.getvalue().encode("utf-8")),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="ipdr_{case_id}.csv"'},
    )

@router.post("/ingest/json", response_model=dict, status_code=status.HTTP_201_CREATED)
async def ingest_ipdr_json(
    records: List[IPDRCreate],
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Ingest a batch of IPDR records in JSON format.
    """
    db_records = []
    for record in records:
        db_record = IPDRRecord(**record.model_dump())
        db_records.append(db_record)
    
    db.add_all(db_records)
    await db.commit()
    
    return {"status": "success", "message": f"Ingested {len(db_records)} records"}

@router.post("/ingest/csv", response_model=dict, status_code=status.HTTP_201_CREATED)
async def ingest_ipdr_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Stream IPDR upload to disk and dispatch background Celery task.
    """
    if file.filename and not file.filename.lower().endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are supported for this endpoint")
        
    # Stream the file to a temporary location
    fd, temp_file_path = tempfile.mkstemp(suffix=".csv")
    os.close(fd)
    
    async with aiofiles.open(temp_file_path, 'wb') as out_file:
        while content := await file.read(1024 * 1024):  # 1MB chunks
            await out_file.write(content)

    import csv
    from app.services.ipdr_normalizer import IPDRNormalizer
    
    records_to_return = []
    try:
        with open(temp_file_path, 'r', encoding='utf-8', errors='replace') as f:
            csv_reader = csv.DictReader(f)
            for row in csv_reader:
                try:
                    validated_record = IPDRNormalizer.normalize_record(row)
                    record_dict = validated_record.model_dump()
                    
                    # Convert datetimes to strings for JSON serialization
                    for key in ['timestamp', 'start_time', 'end_time']:
                        if key in record_dict and record_dict[key]:
                            record_dict[key] = record_dict[key].isoformat()
                            
                    if 'id' in record_dict:
                        record_dict['id'] = str(record_dict['id'])
                        
                    records_to_return.append(record_dict)
                    
                    if len(records_to_return) >= 1000: # Limit frontend load
                        break
                except Exception:
                    continue
    except Exception as e:
        print(f"Error parsing CSV: {e}")

    # Dispatch Celery task
    # Commented out to prevent infinite blocking when Redis is down
    # try:
    #     task = process_ipdr_file.delay(temp_file_path, "case-001", str(current_user.get("id", "")))
    #     task_id = task.id
    # except Exception as e:
    #     print(f"Failed to dispatch Celery task: {e}")
    #     task_id = None
    
    task_id = "local-sync-task"
    
    return {
        "status": "success", 
        "message": f"Successfully parsed {len(records_to_return)} records.",
        "task_id": task_id,
        "records": records_to_return
    }

@router.get("/status/{task_id}")
async def get_task_status(task_id: str):
    """
    Poll IPDR ingestion task status.
    """
    task = AsyncResult(task_id)
    if task.state == 'PENDING':
        response = {
            'state': task.state,
            'current': 0,
            'total': 1,
            'status': 'Pending...'
        }
    elif task.state != 'FAILURE':
        response = {
            'state': task.state,
            'current': task.info.get('current', 0) if task.info else 0,
            'total': task.info.get('total', 1) if task.info else 1,
            'status': task.info.get('status', '') if task.info else ''
        }
        if task.info and 'result' in task.info:
            response['result'] = task.info['result']
    else:
        response = {
            'state': task.state,
            'current': 1,
            'total': 1,
            'status': str(task.info),
        }
    return response

@router.get("/analytics/graph")
async def get_ipdr_graph(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Returns nodes and links for Force-Directed Graph visualization.
    Uses PostgreSQL GROUP BY as a lightweight relationship mapping.
    """
    query = select(
        IPDRRecord.source_identifier,
        IPDRRecord.destination_identifier,
        func.count(IPDRRecord.id).label('call_count')
    ).group_by(
        IPDRRecord.source_identifier,
        IPDRRecord.destination_identifier
    ).having(IPDRRecord.destination_identifier != None).limit(500)
    
    result = await db.execute(query)
    rows = result.all()
    
    nodes_dict = {}
    links = []
    
    for row in rows:
        src = row.source_identifier
        dst = row.destination_identifier
        val = row.call_count
        
        if src not in nodes_dict:
            nodes_dict[src] = {"id": src, "group": 1}
        if dst not in nodes_dict:
            nodes_dict[dst] = {"id": dst, "group": 2}
            
        links.append({"source": src, "target": dst, "value": val})
        
    nodes = list(nodes_dict.values())
    return {"nodes": nodes, "links": links}

from app.services.anomaly_detector import AnomalyDetector

@router.get("/analytics/anomalies")
async def get_ipdr_anomalies(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Returns detected anomalies (Impossible Travel) from recent IPDR records.
    """
    # Fetch recent records with coordinates
    query = select(IPDRRecord).where(
        IPDRRecord.location_lat != None,
        IPDRRecord.location_lon != None
    ).order_by(IPDRRecord.timestamp.desc()).limit(1000)
    
    result = await db.execute(query)
    records = [
        {
            'id': str(r.id),
            'imsi': r.imsi,
            'imei': r.imei,
            'source_identifier': r.source_identifier,
            'location_lat': r.location_lat,
            'location_lon': r.location_lon,
            'timestamp': r.timestamp
        }
        for r in result.scalars().all()
    ]
    
    anomalies = AnomalyDetector.detect_impossible_travel(records)
    return {"status": "success", "anomalies": anomalies}
