from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, BigInteger, Boolean, UniqueConstraint
import uuid
from datetime import datetime
from .base import Base


class EvidenceFile(Base):
    __tablename__ = "evidence_files"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id"), index=True, nullable=False)
    filename = Column(String(255), nullable=False)
    file_size = Column(BigInteger, default=0)

    md5 = Column(String(32), index=True)
    sha1 = Column(String(40), index=True)
    sha256 = Column(String(64), index=True, nullable=False)
    sha512 = Column(String(128))

    operator = Column(String(32), default="unknown")       # airtel | jio | vi | unknown
    file_category = Column(String(32), default="ipdr")     # ipdr | cdr | nat | unknown
    record_count = Column(Integer, default=0)
    duplicates_skipped = Column(Integer, default=0)
    status = Column(String(32), default="completed")       # processing | completed | duplicate | failed
    error_message = Column(Text, nullable=True)

    uploaded_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("case_id", "sha256", name="uq_evidence_file_case_sha256"),
    )


class IPDRRecord(Base):
    __tablename__ = "ipdr_records"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id"), index=True)
    source_file_id = Column(String, ForeignKey("evidence_files.id"), index=True, nullable=True)

    timestamp = Column(DateTime(timezone=True), nullable=False, index=True)

    operator = Column(String(32), default="unknown", index=True)
    record_source = Column(String(16), default="ipdr", index=True)  # ipdr | cdr | nat
    msisdn = Column(String(50), index=True, nullable=True)

    source_identifier = Column(String(255), index=True)
    destination_identifier = Column(String(255), index=True)

    source_ip = Column(String(64), index=True, nullable=True)
    source_port = Column(Integer, nullable=True)
    destination_ip = Column(String(64), index=True, nullable=True)
    destination_port = Column(Integer, nullable=True, index=True)
    nat_public_ip = Column(String(64), index=True, nullable=True)
    nat_public_port = Column(Integer, nullable=True)

    protocol_type = Column(String(50))  # Voice, SMS, Data, TCP, UDP
    protocol = Column(String(32), index=True, nullable=True)
    app_name = Column(String(100), index=True, nullable=True)
    app_category = Column(String(32), index=True, nullable=True)  # voip | vpn | web | apps | crypto | banking | other

    duration_seconds = Column(Integer, default=0)

    cell_id = Column(String(100), index=True)
    cell_location = Column(String(255), nullable=True)
    location_lat = Column(Float)
    location_lon = Column(Float)

    bytes_up = Column(BigInteger, default=0)
    bytes_down = Column(BigInteger, default=0)

    imei = Column(String(100), index=True)
    imsi = Column(String(100), index=True)

    record_hash = Column(String(64), index=True, nullable=True)

    __table_args__ = (
        UniqueConstraint("case_id", "record_hash", name="uq_ipdr_case_record_hash"),
    )


class IPMetadata(Base):
    __tablename__ = "ip_metadata"

    ip = Column(String(64), primary_key=True)
    country = Column(String(100), nullable=True)
    city = Column(String(100), nullable=True)
    isp = Column(String(255), nullable=True)
    org = Column(String(255), nullable=True)
    asn = Column(String(64), nullable=True)
    ptr_record = Column(String(255), nullable=True)
    cdn_provider = Column(String(100), nullable=True)

    is_vpn = Column(Boolean, default=False)
    is_proxy = Column(Boolean, default=False)
    is_tor = Column(Boolean, default=False)
    is_datacenter = Column(Boolean, default=False)
    is_banking = Column(Boolean, default=False)
    is_crypto = Column(Boolean, default=False)

    lat = Column(Float, nullable=True)
    lon = Column(Float, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow)


class ChainOfCustodyLog(Base):
    __tablename__ = "chain_of_custody_logs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id"), index=True, nullable=False)
    evidence_file_id = Column(String, ForeignKey("evidence_files.id"), nullable=True)
    action = Column(String(100), nullable=False)
    from_person = Column(String(150), nullable=True)
    to_person = Column(String(150), nullable=False)
    purpose = Column(String(255), nullable=True)
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime(timezone=True), default=datetime.utcnow)


class CaseFinding(Base):
    __tablename__ = "case_findings"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    case_id = Column(String, ForeignKey("cases.id"), index=True, nullable=False)
    author = Column(String(150), default="Investigator")
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    severity = Column(String(32), default="info")
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
