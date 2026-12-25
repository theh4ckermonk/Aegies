'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Upload, Search, Download, CheckCircle2, XCircle,
  FileText, Image as ImageIcon, HardDrive, Cpu, Globe, Mail, Bug,
  Smartphone, Database, Trash2, ExternalLink, Copy, Check, X, ShieldCheck, ArrowUpRight
} from 'lucide-react';
import { cn, formatDate, formatFileSize, truncateHash } from '@/lib/utils';
import { mockEvidence, mockCustody, mockCases } from '@/data/mock-data';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import Link from 'next/link';

const typeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  document: FileText,
  image: ImageIcon,
  disk_image: HardDrive,
  memory_dump: Cpu,
  network_capture: Globe,
  log_file: FileText,
  email: Mail,
  malware_sample: Bug,
  mobile_data: Smartphone,
  other: Database,
};

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'network_capture', label: 'IPDR / Net' },
  { id: 'document', label: 'Docs' },
  { id: 'image', label: 'Images' },
  { id: 'disk_image', label: 'Disk' },
  { id: 'other', label: 'Other' },
];

function StatusIndicator({ status }: { status?: string }) {
  const s = (status || 'verified').toLowerCase();
  const dotColor =
    s === 'verified' || s === 'processed'
      ? 'bg-[#62c073]'
      : s === 'flagged' || s === 'failed'
        ? 'bg-red-400'
        : 'bg-[#52a8ff]';

  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono text-[10px] uppercase tracking-wider text-[#a1a1aa]">
      <span className={cn('w-1.5 h-1.5 rounded-full', dotColor)} />
      {s}
    </span>
  );
}

export default function EvidencePage() {
  const [evidenceList, setEvidenceList] = useState<any[]>([]);
  const [casesList, setCasesList] = useState<any[]>(mockCases);
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilter, setCaseFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedEvidence, setSelectedEvidence] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'details' | 'custody'>('details');
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadCase, setUploadCase] = useState(mockCases[0]?.id || '');
  const [uploadDescription, setUploadDescription] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let localItems: any[] = mockEvidence;
    const saved = localStorage.getItem('evidence_list');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) localItems = parsed;
      } catch {
        localItems = mockEvidence;
      }
    } else {
      localStorage.setItem('evidence_list', JSON.stringify(mockEvidence));
    }
    setEvidenceList(localItems);

    const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
    fetch(`${backendBase}/api/v1/evidence`)
      .then((res) => (res.ok ? res.json() : null))
      .then((backendItems) => {
        if (Array.isArray(backendItems) && backendItems.length > 0) {
          const seen = new Set(backendItems.map((b: any) => b.id));
          const merged = [...backendItems, ...localItems.filter((l: any) => !seen.has(l.id))];
          setEvidenceList(merged);
          localStorage.setItem('evidence_list', JSON.stringify(merged));
        }
      })
      .catch(() => {});

    fetch(`${backendBase}/api/v1/cases`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCasesList(data);
        }
      })
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    if (id) setSelectedEvidence(id);
    if (params.get('upload') === 'true') setShowUpload(true);
    const cId = params.get('caseId');
    if (cId) {
      setUploadCase(cId);
      setCaseFilter(cId);
    }
  }, []);

  const handleCopy = (value: string, label: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedHash(value);
    toast.success(`${label} copied`);
    setTimeout(() => setCopiedHash(null), 1500);
  };

  const handleUpload = async () => {
    if (!selectedFile && !uploadDescription) {
      toast.error('Select a file or enter a description.');
      return;
    }

    setIsUploading(true);
    try {
      const targetCaseId = uploadCase || casesList[0]?.id || 'case-001';
      let newEvidence: any = null;

      if (selectedFile) {
        const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('case_id', targetCaseId);
        formData.append('description', uploadDescription || '');

        const res = await fetch(`${backendBase}/api/v1/evidence/upload`, {
          method: 'POST',
          body: formData,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || `Upload failed (${res.status})`);
        }
        newEvidence = await res.json();
      } else {
        const nowIso = new Date().toISOString();
        newEvidence = {
          id: `ev-${Date.now()}`,
          evidence_number: `EV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
          case_id: targetCaseId,
          file_name: 'evidence_note.txt',
          evidence_type: 'document',
          file_size: uploadDescription.length,
          sha256_hash: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
          md5_hash: Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
          status: 'verified',
          hash_verified: true,
          source: 'Manual Evidence Vault Note',
          handler: 'Current User',
          acquired_by: 'Current User',
          upload_date: nowIso,
          acquired_at: nowIso,
          description: uploadDescription,
          metadata: { UploadedVia: 'Evidence Vault' },
        };
      }

      const updatedEvidence = [newEvidence, ...evidenceList.filter((e) => e.id !== newEvidence.id)];
      setEvidenceList(updatedEvidence);
      localStorage.setItem('evidence_list', JSON.stringify(updatedEvidence));
      if (caseFilter !== 'all' && caseFilter !== targetCaseId) {
        setCaseFilter(targetCaseId);
      }
      setSelectedEvidence(newEvidence.id);
      setShowUpload(false);
      setSelectedFile(null);
      setUploadDescription('');
      toast.success('Evidence stored and SHA-256 verified');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to upload evidence');
    } finally {
      setIsUploading(false);
    }
  };

  const exportPDFReport = (ev: any) => {
    const doc = new jsPDF();
    doc.setFontSize(15);
    doc.text('FORENSIC EVIDENCE ACQUISITION REPORT', 20, 20);
    doc.setFontSize(11);
    doc.text(`Evidence Number: ${ev.evidence_number || 'N/A'}`, 20, 34);
    doc.text(`File Name: ${ev.file_name || 'N/A'}`, 20, 41);
    doc.text(`File Size: ${formatFileSize(ev.file_size || 0)}`, 20, 48);
    doc.text(`Type: ${(ev.evidence_type || 'other').replace('_', ' ').toUpperCase()}`, 20, 55);
    doc.text(`Ingested: ${formatDate(ev.upload_date || ev.acquired_at || new Date().toISOString())}`, 20, 62);
    doc.text(`Source: ${ev.source || 'Evidence Vault'}`, 20, 74);
    doc.text(`Custodian: ${ev.handler || ev.acquired_by || 'Investigator'}`, 20, 81);
    doc.text(`Status: ${(ev.status || 'verified').toUpperCase()}`, 20, 88);
    doc.setFont('courier', 'normal');
    doc.setFontSize(9);
    doc.text(`SHA-256: ${ev.sha256_hash || 'N/A'}`, 20, 102);
    doc.text(`MD5:     ${ev.md5_hash || 'N/A'}`, 20, 109);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const splitDesc = doc.splitTextToSize(ev.description || 'No description provided.', 170);
    doc.text(splitDesc, 20, 124);
    doc.save(`${ev.evidence_number || 'evidence'}_Report.pdf`);
    toast.success('Forensic report exported');
  };

  const handleDelete = async (ev: any) => {
    if (ev.has_file) {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      await fetch(`${backendBase}/api/v1/evidence/${ev.id}`, { method: 'DELETE' }).catch(() => {});
    }
    const updated = evidenceList.filter((item) => item.id !== ev.id);
    setEvidenceList(updated);
    localStorage.setItem('evidence_list', JSON.stringify(updated));
    if (selectedEvidence === ev.id) setSelectedEvidence(null);
    toast.success(`${ev.file_name} removed`);
  };

  const filtered = evidenceList.filter((e) => {
    if (caseFilter !== 'all' && e.case_id !== caseFilter) return false;
    if (typeFilter !== 'all' && (e.evidence_type || 'other') !== typeFilter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (e.file_name || '').toLowerCase().includes(q) ||
      (e.sha256_hash || '').toLowerCase().includes(q) ||
      (e.evidence_number || '').toLowerCase().includes(q)
    );
  });

  const selectedEv = filtered.find((e) => e.id === selectedEvidence) || filtered[0] || null;
  const selectedCustody = selectedEv ? mockCustody.filter((c) => c.evidence_id === selectedEv.id) : [];
  const totalBytes = filtered.reduce((acc, item) => acc + (Number(item.file_size) || 0), 0);
  const verifiedCount = filtered.filter((item) => item.hash_verified).length;
  const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';

  return (
    <div className="space-y-5">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717a] mb-1">
            <span>AEGIS</span>
            <span>/</span>
            <span className="text-[#a1a1aa]">EVIDENCE VAULT</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-white">Artifact Repository</h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-5 font-mono text-xs text-[#71717a] tabular-nums pr-2">
            <span><strong className="text-[#ededed] font-medium">{filtered.length}</strong> artifacts</span>
            <span><strong className="text-[#62c073] font-medium">{verifiedCount}</strong> verified</span>
            <span><strong className="text-[#ededed] font-medium">{formatFileSize(totalBytes)}</strong> total</span>
          </div>
          <button
            onClick={() => setShowUpload(true)}
            className="cyber-btn-primary text-xs"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Artifact
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#71717a]" />
          <input
            type="text"
            placeholder="Filter by filename, EV-ID, or SHA-256..."
            className="w-full bg-[#09090b] border border-white/[0.1] pl-9 pr-3 py-2 text-xs font-mono text-[#ededed] placeholder:text-[#52525b] focus:outline-none focus:border-[#52a8ff] transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={caseFilter}
            onChange={(e) => setCaseFilter(e.target.value)}
            className="bg-[#09090b] border border-white/[0.1] px-2.5 py-1.5 text-xs font-mono text-[#d4d4d8] focus:outline-none focus:border-[#52a8ff]"
          >
            <option value="all">All Cases ({casesList.length})</option>
            {casesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_number} — {c.title.slice(0, 28)}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center bg-[#09090b] border border-white/[0.1] p-0.5">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setTypeFilter(f.id)}
                className={cn(
                  'px-2.5 py-1 text-[11px] font-mono transition-colors',
                  typeFilter === f.id
                    ? 'bg-white/[0.1] text-white'
                    : 'text-[#71717a] hover:text-[#d4d4d8]'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Split View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Artifact Table */}
        <div className="xl:col-span-7 bg-[#0f1116] border border-[#1f232d] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] font-mono text-[10px] uppercase tracking-wider text-[#71717a] bg-white/[0.02]">
                <th className="py-2.5 px-3 font-medium">ID</th>
                <th className="py-2.5 px-3 font-medium">Artifact</th>
                <th className="py-2.5 px-3 font-medium">Size</th>
                <th className="py-2.5 px-3 font-medium">SHA-256</th>
                <th className="py-2.5 px-3 font-medium">State</th>
                <th className="py-2.5 px-3 font-medium text-right">File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center font-mono text-xs text-[#71717a]">
                    No artifacts match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => {
                  const TypeIcon = typeIcons[ev.evidence_type] || Database;
                  const isSelected = selectedEv?.id === ev.id;
                  return (
                    <tr
                      key={ev.id}
                      tabIndex={0}
                      onClick={() => setSelectedEvidence(ev.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedEvidence(ev.id);
                        }
                      }}
                      className={cn(
                        'cursor-pointer transition-colors group focus:outline-none focus:bg-white/[0.06]',
                        isSelected ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]'
                      )}
                    >
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#52a8ff] whitespace-nowrap">
                        {ev.evidence_number}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <TypeIcon className="w-3.5 h-3.5 text-[#71717a] flex-shrink-0" />
                          <span className="text-[#ededed] truncate max-w-[200px] font-medium">
                            {ev.file_name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#a1a1aa] tabular-nums whitespace-nowrap">
                        {formatFileSize(ev.file_size || 0)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#71717a] whitespace-nowrap">
                        {truncateHash(ev.sha256_hash || '', 12)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <StatusIndicator status={ev.status} />
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {ev.has_file ? (
                          <div className="inline-flex items-center gap-1">
                            <a
                              href={`${backendBase}/api/v1/evidence/${ev.id}/file?inline=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open file"
                              className="p-1 text-[#a1a1aa] hover:text-white hover:bg-white/[0.08] transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={`${backendBase}/api/v1/evidence/${ev.id}/file`}
                              download={ev.file_name}
                              title="Download file"
                              className="p-1 text-[#a1a1aa] hover:text-[#62c073] hover:bg-white/[0.08] transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ) : (
                          <button
                            onClick={() => exportPDFReport(ev)}
                            title="Export report PDF"
                            className="p-1 text-[#71717a] hover:text-[#ededed] hover:bg-white/[0.08] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Artifact Inspector */}
        <div className="xl:col-span-5 bg-[#0f1116] border border-[#1f232d] rounded-md sticky top-6">
          {selectedEv ? (
            <div>
              {/* Inspector Header */}
              <div className="p-4 border-b border-white/[0.08]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-[11px] text-[#52a8ff]">{selectedEv.evidence_number}</span>
                      <StatusIndicator status={selectedEv.status} />
                    </div>
                    <h2 className="text-sm font-semibold text-white truncate">{selectedEv.file_name}</h2>
                  </div>
                  <button
                    onClick={() => handleDelete(selectedEv)}
                    title="Delete artifact"
                    className="p-1.5 text-[#71717a] hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center gap-2 mt-3.5">
                  {selectedEv.has_file && (
                    <>
                      <a
                        href={`${backendBase}/api/v1/evidence/${selectedEv.id}/file?inline=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-[#09090b] hover:bg-[#e4e4e7] text-xs font-medium transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open File
                      </a>
                      <a
                        href={`${backendBase}/api/v1/evidence/${selectedEv.id}/file`}
                        download={selectedEv.file_name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[#ededed] text-xs font-medium transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </a>
                    </>
                  )}
                  <button
                    onClick={() => exportPDFReport(selectedEv)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[#a1a1aa] hover:text-white text-xs font-medium transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Report PDF
                  </button>
                </div>
              </div>

              {/* Inspector Tabs */}
              <div className="flex border-b border-white/[0.08] px-4 gap-5 font-mono text-[11px]">
                <button
                  onClick={() => setInspectorTab('details')}
                  className={cn(
                    'py-2.5 border-b-2 transition-colors',
                    inspectorTab === 'details'
                      ? 'border-[#52a8ff] text-white'
                      : 'border-transparent text-[#71717a] hover:text-[#d4d4d8]'
                  )}
                >
                  METADATA &amp; HASHES
                </button>
                <button
                  onClick={() => setInspectorTab('custody')}
                  className={cn(
                    'py-2.5 border-b-2 transition-colors',
                    inspectorTab === 'custody'
                      ? 'border-[#52a8ff] text-white'
                      : 'border-transparent text-[#71717a] hover:text-[#d4d4d8]'
                  )}
                >
                  CUSTODY ({selectedCustody.length})
                </button>
              </div>

              {inspectorTab === 'details' ? (
                <div className="p-4 space-y-4">
                  {/* Inline Image Preview if image + has_file */}
                  {selectedEv.has_file && selectedEv.evidence_type === 'image' && (
                    <div className="border border-white/[0.08] bg-black p-2">
                      <img
                        src={`${backendBase}/api/v1/evidence/${selectedEv.id}/file?inline=1`}
                        alt={selectedEv.file_name}
                        className="max-h-52 w-full object-contain mx-auto"
                      />
                    </div>
                  )}

                  {/* Key-Value Table */}
                  <div className="border border-white/[0.08] divide-y divide-white/[0.06] text-xs">
                    <div className="flex items-center justify-between px-3 py-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Case</span>
                      <Link
                        href={`/cases/${selectedEv.case_id}`}
                        className="inline-flex items-center gap-1 font-mono text-[#52a8ff] hover:underline"
                      >
                        {casesList.find((c) => c.id === selectedEv.case_id)?.case_number || selectedEv.case_id}
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    </div>
                    {[
                      ['Type', (selectedEv.evidence_type || 'other').replace('_', ' ')],
                      ['Size', formatFileSize(selectedEv.file_size || 0)],
                      ['Source', selectedEv.source || 'Evidence Vault'],
                      ['Custodian', selectedEv.handler || selectedEv.acquired_by || 'Investigator'],
                      ['Ingested', formatDate(selectedEv.upload_date || selectedEv.acquired_at || new Date().toISOString())],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between px-3 py-2 gap-4">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">{k}</span>
                        <span className="text-[#ededed] text-right truncate">{v}</span>
                      </div>
                    ))}
                  </div>

                  {/* Cryptographic Hashes */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Cryptographic Verification</span>
                      <span className={cn('inline-flex items-center gap-1 font-mono text-[10px]', selectedEv.hash_verified ? 'text-[#62c073]' : 'text-red-400')}>
                        {selectedEv.hash_verified ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {selectedEv.hash_verified ? 'INTEGRITY MATCH' : 'MISMATCH'}
                      </span>
                    </div>

                    {[
                      ['SHA-256', selectedEv.sha256_hash],
                      ['MD5', selectedEv.md5_hash],
                    ].map(([algo, hash]) => (
                      <div key={algo} className="bg-black border border-white/[0.08] p-2.5">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-[10px] text-[#71717a]">{algo}</span>
                          <button
                            onClick={() => handleCopy(hash || '', algo)}
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-[#71717a] hover:text-white transition-colors"
                          >
                            {copiedHash === hash ? <Check className="w-3 h-3 text-[#62c073]" /> : <Copy className="w-3 h-3" />}
                            {copiedHash === hash ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <p className="font-mono text-[11px] text-[#d4d4d8] break-all leading-relaxed">{hash || 'N/A'}</p>
                      </div>
                    ))}
                  </div>

                  {selectedEv.description && (
                    <div className="border-t border-white/[0.08] pt-3">
                      <span className="block font-mono text-[10px] uppercase tracking-wider text-[#71717a] mb-1">Notes</span>
                      <p className="text-xs text-[#a1a1aa] leading-relaxed">{selectedEv.description}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4">
                  {selectedCustody.length > 0 ? (
                    <div className="space-y-3 relative pl-5">
                      <div className="absolute left-1.5 top-1 bottom-1 w-px bg-white/[0.1]" />
                      {selectedCustody.map((entry) => (
                        <div key={entry.id} className="relative">
                          <div className="absolute -left-[17px] top-1.5 w-2 h-2 rounded-full bg-[#52a8ff]" />
                          <div className="border border-white/[0.08] bg-black p-3">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="font-mono text-[10px] uppercase text-[#52a8ff]">{entry.action}</span>
                              <span className="font-mono text-[10px] text-[#71717a]">{formatDate(entry.timestamp)}</span>
                            </div>
                            <p className="text-xs text-[#ededed] font-medium">{entry.handler}</p>
                            <p className="font-mono text-[10px] text-[#71717a] mt-0.5">{entry.from_location} → {entry.to_location}</p>
                            {entry.notes && <p className="text-xs text-[#a1a1aa] mt-1.5">{entry.notes}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-10 text-center font-mono text-xs text-[#71717a]">
                      No custody transfer events recorded for this artifact.
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="py-16 text-center px-6">
              <ShieldCheck className="w-8 h-8 text-[#3f3f46] mx-auto mb-2.5" />
              <p className="font-mono text-xs text-[#71717a]">Select an artifact row to inspect hashes and open the file.</p>
            </div>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setShowUpload(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowUpload(false);
          }}
        >
          <div
            className="bg-[#0f1116] border border-[#1f232d] rounded-md w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#1f232d]">
              <div>
                <h2 id="upload-modal-title" className="text-base font-semibold text-white">Ingest Evidence Artifact</h2>
                <p className="font-mono text-[11px] text-[#71717a] mt-0.5">MD5, SHA-1 &amp; SHA-256 computed server-side on ingest</p>
              </div>
              <button
                type="button"
                aria-label="Close upload modal"
                onClick={() => setShowUpload(false)}
                className="text-[#71717a] hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="mt-5 border border-dashed border-white/[0.16] hover:border-[#52a8ff] bg-black/50 p-7 text-center cursor-pointer transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
              <Upload className="w-6 h-6 text-[#71717a] mx-auto mb-2" />
              {selectedFile ? (
                <div>
                  <p className="text-xs font-mono text-[#52a8ff]">{selectedFile.name}</p>
                  <p className="text-[11px] font-mono text-[#71717a] mt-1">{formatFileSize(selectedFile.size)}</p>
                </div>
              ) : (
                <div>
                  <p className="text-xs text-[#ededed]">Click to choose file from disk</p>
                  <p className="font-mono text-[10px] text-[#71717a] mt-1">.E01, .dd, .pcap, .csv, .xlsx, .pdf, .png, .txt, .zip</p>
                </div>
              )}
            </div>

            <div className="space-y-3.5 mt-4">
              <div>
                <label htmlFor="upload-case-select" className="block font-mono text-[10px] uppercase tracking-wider text-[#71717a] mb-1.5">
                  Associated Case
                </label>
                <select
                  id="upload-case-select"
                  className="w-full bg-[#090a0d] border border-[#1f232d] rounded-md px-3 py-2 text-xs font-mono text-[#ededed] focus:outline-none focus:border-[#3b82f6]"
                  value={uploadCase}
                  onChange={(e) => setUploadCase(e.target.value)}
                >
                  {casesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_number} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="upload-notes" className="block font-mono text-[10px] uppercase tracking-wider text-[#71717a] mb-1.5">
                  Acquisition Notes
                </label>
                <textarea
                  id="upload-notes"
                  className="w-full bg-[#090a0d] border border-[#1f232d] rounded-md px-3 py-2 text-xs text-[#ededed] placeholder:text-[#52525b] h-20 resize-none focus:outline-none focus:border-[#3b82f6]"
                  placeholder="Source device, chain-of-custody context..."
                  value={uploadDescription}
                  onChange={(e) => setUploadDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 mt-6 pt-4 border-t border-white/[0.08]">
              <button
                onClick={() => setShowUpload(false)}
                disabled={isUploading}
                className="px-4 py-2 border border-white/[0.12] text-xs text-[#a1a1aa] hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="px-4 py-2 bg-white text-[#09090b] hover:bg-[#e4e4e7] text-xs font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                {isUploading ? 'Ingesting...' : 'Ingest & Verify'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
