'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Upload, X, File, CheckCircle, AlertCircle, ShieldCheck, ArrowRight, Download } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function SecureUpload() {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [casesList, setCasesList] = useState<any[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>('case-001');
  const [uploadedItem, setUploadedItem] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
    fetch(`${backendBase}/api/v1/cases`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCasesList(data);
          setSelectedCaseId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (selectedFile: File) => {
    if (selectedFile.size > 100 * 1024 * 1024) {
      toast.error('File exceeds 100MB limit');
      return;
    }
    setFile(selectedFile);
    setStatus('idle');
    setUploadProgress(0);
  };

  const uploadFile = async () => {
    if (!file) return;
    setStatus('uploading');
    setUploadProgress(20);

    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('case_id', selectedCaseId || 'case-001');
      formData.append('description', `Uploaded via Upload Center: ${file.name}`);

      setUploadProgress(60);
      const res = await fetch(`${backendBase}/api/v1/evidence/upload`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Upload failed (${res.status})`);
      }
      const created = await res.json();
      setUploadedItem(created);

      // Sync to localStorage evidence_list as well
      try {
        const existing = JSON.parse(localStorage.getItem('evidence_list') || '[]');
        const next = [created, ...(Array.isArray(existing) ? existing.filter((x: any) => x.id !== created.id) : [])];
        localStorage.setItem('evidence_list', JSON.stringify(next));
      } catch {}

      setUploadProgress(100);
      setStatus('success');
      toast.success('Evidence uploaded and stored in Evidence Vault');
    } catch (error: any) {
      setStatus('error');
      toast.error(error?.message || 'Failed to upload file');
    }
  };

  return (
    <div className="cyber-card-flat max-w-2xl mx-auto mt-8 relative overflow-hidden">
      <div className="flex items-center gap-3 mb-6 border-b border-cyber-border pb-4">
        <ShieldCheck className="w-6 h-6 text-cyber-accent" />
        <div>
          <h2 className="text-lg font-bold text-white">Secure Upload Portal</h2>
          <p className="text-xs text-cyber-muted">Submit malware samples for automated analysis</p>
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-xs font-medium text-cyber-muted mb-1.5 uppercase tracking-wider">Associated Case</label>
        <select
          className="cyber-input"
          value={selectedCaseId}
          onChange={(e) => setSelectedCaseId(e.target.value)}
        >
          {casesList.length > 0 ? (
            casesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_number} — {c.title}
              </option>
            ))
          ) : (
            <option value="case-001">CIIP-2026-0147 — Default Case</option>
          )}
        </select>
      </div>

      <form 
        onDragEnter={handleDrag}
        onSubmit={(e) => e.preventDefault()}
        className="relative"
      >
        <input 
          ref={inputRef}
          type="file" 
          className="hidden" 
          onChange={handleChange}
        />
        
        {!file ? (
          <div 
            className={cn(
              "border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer",
              dragActive ? "border-cyber-accent bg-cyber-accent/5" : "border-cyber-border hover:border-cyber-accent/50 hover:bg-cyber-surface"
            )}
            onClick={() => inputRef.current?.click()}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <Upload className="w-12 h-12 text-cyber-muted mx-auto mb-4" />
            <p className="text-cyber-text font-medium mb-1">Drag and drop file here</p>
            <p className="text-xs text-cyber-muted">Max file size: 100MB</p>
          </div>
        ) : (
          <div className="border border-cyber-border rounded-xl p-6 bg-cyber-surface">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-cyber-bg rounded-lg flex items-center justify-center border border-cyber-border">
                  <File className="w-6 h-6 text-cyber-accent" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white truncate max-w-[300px]">{file.name}</p>
                  <p className="text-xs text-cyber-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>
              
              {status === 'idle' && (
                <button 
                  onClick={() => setFile(null)}
                  className="p-2 text-cyber-muted hover:text-red-400 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
              {status === 'success' && <CheckCircle className="w-6 h-6 text-green-400" />}
              {status === 'error' && <AlertCircle className="w-6 h-6 text-red-400" />}
            </div>

            {status !== 'idle' && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-cyber-muted">
                  <span>{status === 'uploading' ? 'Uploading...' : status === 'success' ? 'Upload Complete' : 'Upload Failed'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full bg-cyber-bg rounded-full h-2 overflow-hidden">
                  <div 
                    className={cn(
                      "h-full transition-all duration-300",
                      status === 'error' ? "bg-red-500" : status === 'success' ? "bg-green-500" : "bg-cyber-accent"
                    )}
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {status === 'idle' && (
              <button 
                onClick={uploadFile}
                className="w-full cyber-btn-primary py-3 flex justify-center mt-4"
              >
                Start Secure Upload
              </button>
            )}

            {status === 'success' && (
              <div className="flex flex-wrap gap-2 mt-4">
                <Link 
                  href={uploadedItem?.id ? `/evidence?id=${uploadedItem.id}` : '/evidence'}
                  className="flex-1 cyber-btn-primary bg-emerald-500/20 text-emerald-400 border-emerald-500/50 hover:bg-emerald-500/30 py-3 flex justify-center items-center gap-2"
                >
                  Open in Evidence Vault <ArrowRight className="w-4 h-4" />
                </Link>
                {uploadedItem?.id && (
                  <a
                    href={`${process.env.NEXT_PUBLIC_BACKEND_URL || ''}/api/v1/evidence/${uploadedItem.id}/file`}
                    download={uploadedItem.file_name}
                    className="cyber-btn-secondary py-3 px-4 flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Download
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
