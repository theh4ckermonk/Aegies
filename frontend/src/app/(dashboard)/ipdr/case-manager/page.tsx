'use client';

import React, { useEffect, useState } from 'react';
import { FolderKanban, Plus } from 'lucide-react';
import { getActiveCase, setActiveCase, ActiveCaseContext, DEFAULT_ACTIVE_CASE } from '@/lib/case-context';
import { formatDateTime } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function IPDRCaseManagerPage() {
  const [casesList, setCasesList] = useState<any[]>([]);
  const [active, setActive] = useState<ActiveCaseContext>(DEFAULT_ACTIVE_CASE);
  const [findings, setFindings] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [severity, setSeverity] = useState('info');

  const loadFindings = (caseId: string) => {
    fetch(`/api/v1/ipdr/cases/${caseId}/findings`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setFindings(d.items || []));
  };

  useEffect(() => {
    const cur = getActiveCase();
    setActive(cur);
    loadFindings(cur.id);
    fetch('/api/v1/cases', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setCasesList(d));
  }, []);

  const handleSelectCase = (c: any) => {
    const ctx: ActiveCaseContext = {
      id: c.id,
      case_number: c.case_number,
      title: c.title,
      investigator: c.lead_investigator?.full_name || 'Investigator',
    };
    setActive(ctx);
    setActiveCase(ctx);
    loadFindings(c.id);
    toast.success(`Active case set to ${c.case_number}`);
  };

  const handleAddFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const res = await fetch(`/api/v1/ipdr/cases/${active.id}/findings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ author: active.investigator, title, content, severity }),
    });
    if (res.ok) {
      setTitle('');
      setContent('');
      toast.success('Finding saved');
      loadFindings(active.id);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <FolderKanban className="w-7 h-7 text-cyber-accent" />
          Case Manager
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Select active investigation case and record persistent notes & findings
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="cyber-card-flat space-y-3">
          <h2 className="text-sm font-semibold text-white">Cases</h2>
          <div className="space-y-2">
            {casesList.map((c) => (
              <button
                key={c.id}
                onClick={() => handleSelectCase(c)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  active.id === c.id
                    ? 'bg-cyber-accent/10 border-cyber-accent/40'
                    : 'bg-cyber-bg border-cyber-border hover:border-cyber-accent/30'
                }`}
              >
                <p className="text-xs font-mono text-cyber-accent">{c.case_number}</p>
                <p className="text-sm text-white font-medium truncate mt-0.5">{c.title}</p>
                <p className="text-[11px] text-cyber-muted mt-0.5">{c.lead_investigator?.full_name || 'Unassigned'}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <form onSubmit={handleAddFinding} className="cyber-card-flat space-y-3">
            <h2 className="text-sm font-semibold text-white">Add Note / Finding to {active.case_number}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Finding title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="cyber-input sm:col-span-2 text-sm"
              />
              <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="cyber-input text-sm">
                <option value="info">Info</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <textarea
              placeholder="Write investigation notes or findings..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="cyber-input h-24 text-sm resize-none"
            />
            <button type="submit" className="cyber-btn-primary text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Save Finding
            </button>
          </form>

          <div className="cyber-card-flat space-y-3">
            <h2 className="text-sm font-semibold text-white">Saved Findings ({findings.length})</h2>
            {findings.length === 0 ? (
              <p className="text-xs text-cyber-muted">No findings recorded for this case yet.</p>
            ) : (
              findings.map((f) => (
                <div key={f.id} className="p-3 rounded-lg bg-cyber-bg border border-cyber-border space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{f.title}</span>
                    <span className="cyber-badge badge-info text-[10px]">{f.severity}</span>
                  </div>
                  <p className="text-xs text-cyber-text-dim">{f.content}</p>
                  <p className="text-[10px] text-cyber-muted">{f.author} · {formatDateTime(f.created_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
