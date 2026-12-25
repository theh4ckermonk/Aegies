'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  UploadCloud, FolderUp, FileSpreadsheet, CheckCircle2, AlertTriangle,
  Copy, Database, Users, FileCheck2, ArrowRight, Loader2, Trash2, Save
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getActiveCase, setActiveCase, DEFAULT_ACTIVE_CASE, ActiveCaseContext } from '@/lib/case-context';
import CaseSelector, { IPDR_DATA_CHANGED_EVENT } from '@/components/ipdr/CaseSelector';
import toast from 'react-hot-toast';

interface UploadedFileInfo {
  id?: string;
  filename: string;
  operator?: string;
  file_category?: string;
  record_count?: number;
  records_inserted?: number;
  duplicates_skipped?: number;
  sha256?: string;
  status: string;
  reason?: string;
  uploaded_at?: string;
}

export default function IPDRUploadPage() {
  const [casesList, setCasesList] = useState<any[]>([]);
  const [activeCase, setActiveCaseState] = useState<ActiveCaseContext>(DEFAULT_ACTIVE_CASE);
  const [filesLoaded, setFilesLoaded] = useState(0);
  const [totalRecords, setTotalRecords] = useState(0);
  const [uniqueMsisdns, setUniqueMsisdns] = useState(0);
  const [loadedFiles, setLoadedFiles] = useState<UploadedFileInfo[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingEvidence, setIsSavingEvidence] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!isUploading) {
      setElapsedSec(0);
      return;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isUploading]);

  const multiFileRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const loadSummary = async (caseId: string) => {
    try {
      const res = await fetch(`/api/v1/ipdr/cases/${caseId}/summary`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setFilesLoaded(data.files_loaded || 0);
      setTotalRecords(data.total_records || 0);
      setUniqueMsisdns(data.unique_msisdns || 0);
      setLoadedFiles(data.files || []);
    } catch (e) {
      console.error('Failed to load IPDR summary:', e);
    }
  };

  useEffect(() => {
    const current = getActiveCase();
    setActiveCaseState(current);
    loadSummary(current.id);

    fetch('/api/v1/cases', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setCasesList(list);
        }
      })
      .catch(() => {});
  }, []);

  const handleCaseChange = (caseId: string) => {
    const found = casesList.find((c) => c.id === caseId);
    const next: ActiveCaseContext = found
      ? {
          id: found.id,
          case_number: found.case_number,
          title: found.title,
          investigator: found.lead_investigator?.full_name || 'Investigator',
        }
      : { ...DEFAULT_ACTIVE_CASE, id: caseId };
    setActiveCaseState(next);
    setActiveCase(next);
    loadSummary(next.id);
  };

  const handleFilesUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const validFiles = Array.from(fileList).filter((f) =>
      /\.(csv|xlsx|xlsm)$/i.test(f.name)
    );

    if (validFiles.length === 0) {
      toast.error('No CSV or XLSX files found in selection.');
      return;
    }

    setIsUploading(true);
    setUploadStatusText(`Uploading & parsing ${validFiles.length} file(s)...`);

    try {
      const formData = new FormData();
      formData.append('case_id', activeCase.id);
      validFiles.forEach((f) => formData.append('files', f, f.name));

      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Upload failed (${res.status})`);
      }

      const data = await res.json();
      setFilesLoaded(data.counters?.files_loaded ?? filesLoaded);
      setTotalRecords(data.counters?.total_records ?? totalRecords);
      setUniqueMsisdns(data.counters?.unique_msisdns ?? uniqueMsisdns);

      const dupFiles = (data.files || []).filter((f: any) => f.status === 'duplicate');
      const failedFiles = (data.files || []).filter((f: any) => f.status === 'failed');
      if (data.records_inserted > 0) {
        toast.success(
          `Imported ${data.records_inserted} records (${data.duplicates_skipped} duplicates skipped)`
        );
      } else if (dupFiles.length > 0) {
        toast.error(dupFiles[0].reason || 'File already loaded in this case (duplicate SHA-256).');
      } else if (failedFiles.length > 0) {
        toast.error(failedFiles[0].reason || 'Failed to parse file.');
      } else {
        toast('No new records found in the selected file(s).');
      }
      await loadSummary(activeCase.id);
      window.dispatchEvent(new Event(IPDR_DATA_CHANGED_EVENT));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
      setUploadStatusText('');
      if (multiFileRef.current) multiFileRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  const handleSaveToEvidence = async () => {
    setIsSavingEvidence(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/cases/${activeCase.id}/save-evidence`, { method: 'POST' });
      if (!res.ok) throw new Error('Failed to save to Case Evidence');
      const data = await res.json();
      const newItems: any[] = data.items || [];
      const existingRaw = localStorage.getItem('evidence_list');
      let existingList: any[] = [];
      if (existingRaw) {
        try { existingList = JSON.parse(existingRaw); } catch { existingList = []; }
      }
      const seen = new Set(existingList.map((e: any) => `${e.case_id}:${e.sha256_hash || e.id}`));
      localStorage.setItem(
        'evidence_list',
        JSON.stringify([...newItems.filter((i) => !seen.has(`${i.case_id}:${i.sha256_hash || i.id}`)), ...existingList])
      );
      window.dispatchEvent(new Event('storage'));
      toast.success(`Saved ${newItems.length} file(s) to Case Evidence`);
    } catch (e: any) {
      toast.error(e?.message || 'Unable to save to Case Evidence');
    } finally {
      setIsSavingEvidence(false);
    }
  };

  const handleClearCaseData = async () => {
    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/cases/${activeCase.id}/records`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to clear case records');
      toast.success('Cleared all IPDR/CDR records for this case.');
      await loadSummary(activeCase.id);
      window.dispatchEvent(new Event(IPDR_DATA_CHANGED_EVENT));
    } catch (e: any) {
      toast.error(e?.message || 'Unable to clear records');
    }
  };

  return (
    <div className="space-y-6 animate-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <UploadCloud className="w-7 h-7 text-cyber-accent" />
            Upload Data
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Load Airtel, Jio & Vi IPDR, CDR, and NAT allocation files (CSV or Excel) into the active case
          </p>
        </div>

        <div className="flex items-center gap-3">
          <CaseSelector
            onChange={(ctx) => {
              setActiveCaseState(ctx);
              loadSummary(ctx.id);
            }}
          />

          <button
            type="button"
            disabled={isSavingEvidence || totalRecords === 0}
            onClick={handleSaveToEvidence}
            className="cyber-btn-secondary text-sm text-emerald-400 border-emerald-500/30 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-4 h-4" /> {isSavingEvidence ? 'Saving...' : 'Save to Evidence'}
          </button>

          <Link href="/ipdr" className="cyber-btn-secondary text-sm flex items-center gap-1.5 whitespace-nowrap">
            IPDR Dashboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Live Counters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="cyber-card-flat flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
            <FileCheck2 className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{filesLoaded}</p>
            <p className="text-xs text-cyber-muted uppercase tracking-wider">Files Loaded</p>
          </div>
        </div>

        <div className="cyber-card-flat flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Database className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{totalRecords.toLocaleString()}</p>
            <p className="text-xs text-cyber-muted uppercase tracking-wider">Total Records</p>
          </div>
        </div>

        <div className="cyber-card-flat flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Users className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{uniqueMsisdns.toLocaleString()}</p>
            <p className="text-xs text-cyber-muted uppercase tracking-wider">MSISDNs</p>
          </div>
        </div>
      </div>

      {/* Upload Controls */}
      <div className="cyber-card-flat border-dashed border-2 border-cyber-border/80 p-8 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-cyber-accent/10 border border-cyber-accent/30 flex items-center justify-center">
          {isUploading ? (
            <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
          ) : (
            <FileSpreadsheet className="w-7 h-7 text-cyber-accent" />
          )}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-white">
            {isUploading ? `${uploadStatusText} (${elapsedSec}s)` : 'Load Operator Files into Case'}
          </h2>
          {isUploading && (
            <div className="w-64 mx-auto mt-3 h-1.5 bg-cyber-surface rounded-full overflow-hidden">
              <div className="h-full bg-cyber-accent animate-pulse w-2/3 rounded-full" />
            </div>
          )}
          <p className="text-xs text-cyber-muted max-w-2xl mx-auto mt-1.5 leading-relaxed">
            Operator & layout (Airtel, Jio, Vi · IPDR, CDR, NAT) are detected automatically. Title lines,
            footers, and disclaimers are skipped. Duplicate files and repeated records across files are counted once.
          </p>
        </div>

        <input
          ref={multiFileRef}
          type="file"
          multiple
          accept=".csv,.xlsx,.xlsm"
          className="hidden"
          onChange={(e) => handleFilesUpload(e.target.files)}
        />
        <input
          ref={folderInputRef}
          type="file"
          // @ts-expect-error webkitdirectory is supported in Chromium/Edge/Firefox
          webkitdirectory=""
          directory=""
          multiple
          className="hidden"
          onChange={(e) => handleFilesUpload(e.target.files)}
        />

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => multiFileRef.current?.click()}
            className="cyber-btn-primary text-sm flex items-center gap-2"
          >
            <UploadCloud className="w-4 h-4" />
            Pick one or multiple CSV/XLSX
          </button>

          <button
            type="button"
            disabled={isUploading}
            onClick={() => folderInputRef.current?.click()}
            className="cyber-btn-secondary text-sm flex items-center gap-2"
          >
            <FolderUp className="w-4 h-4" />
            Load all IPDR files from a folder
          </button>

          <button
            type="button"
            disabled={isUploading}
            onClick={async () => {
              setIsUploading(true);
              setUploadStatusText('Loading sample Airtel, Jio & Vi case files...');
              try {
                const res = await fetch(`/api/v1/ipdr/cases/${activeCase.id}/load-sample`, { method: 'POST' });
                const d = await res.json();
                toast.success(`Loaded sample case (${d.records_inserted} new records)`);
                await loadSummary(activeCase.id);
      window.dispatchEvent(new Event(IPDR_DATA_CHANGED_EVENT));
              } catch {
                toast.error('Failed to load sample dataset');
              } finally {
                setIsUploading(false);
                setUploadStatusText('');
              }
            }}
            className="cyber-btn-secondary text-sm flex items-center gap-2 border-cyan-500/30 text-cyan-300"
          >
            Load Sample Airtel/Jio/Vi Case
          </button>
        </div>
      </div>

      {/* Loaded Files Table */}
      <div className="cyber-card-flat overflow-hidden p-0">
        <div className="flex items-center justify-between px-5 py-4 border-b border-cyber-border">
          <h3 className="text-sm font-semibold text-white">Loaded Case Files ({loadedFiles.length})</h3>
          {loadedFiles.length > 0 && (
            <button
              type="button"
              onClick={handleClearCaseData}
              className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Case Data
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cyber-surface/70 text-cyber-muted uppercase tracking-wider border-b border-cyber-border">
              <tr>
                <th className="py-3 px-4">Filename</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Records</th>
                <th className="py-3 px-4">Dups Skipped</th>
                <th className="py-3 px-4">SHA-256</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyber-border/50">
              {loadedFiles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-cyber-muted">
                    No files loaded in {activeCase.case_number} yet. Pick CSV/XLSX files or a folder above.
                  </td>
                </tr>
              ) : (
                loadedFiles.map((f, idx) => (
                  <tr key={f.id || `${f.filename}-${idx}`} className="hover:bg-cyber-surface/40">
                    <td className="py-3 px-4 font-medium text-white">{f.filename}</td>
                    <td className="py-3 px-4 uppercase text-cyber-accent font-mono">
                      {f.operator || 'unknown'}
                    </td>
                    <td className="py-3 px-4 uppercase text-cyber-text-dim">
                      {f.file_category || 'ipdr'}
                    </td>
                    <td className="py-3 px-4 text-white font-mono">
                      {(f.record_count ?? f.records_inserted ?? 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-amber-400 font-mono">
                      {(f.duplicates_skipped ?? 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-cyber-muted">
                      {f.sha256 ? `${f.sha256.slice(0, 12)}...` : '-'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={cn(
                          'cyber-badge text-[10px]',
                          f.status === 'completed'
                            ? 'badge-success'
                            : f.status === 'duplicate'
                            ? 'badge-warning'
                            : 'badge-danger'
                        )}
                      >
                        {f.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
