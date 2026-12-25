'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Users, UploadCloud, Loader2, CheckCircle2 } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import { formatDateTime } from '@/lib/utils';

export default function IPDRBPartyPage() {
  const [data, setData] = useState<any>(null);
  const [target, setTarget] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadMatches = (caseId: string, msisdn?: string) => {
    setLoading(true);
    const q = msisdn ? `?target_msisdn=${encodeURIComponent(msisdn)}` : '';
    fetch(`/api/v1/ipdr/cases/${caseId}/b-party${q}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        if (d?.target_msisdn && !msisdn) setTarget(d.target_msisdn);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const active = getActiveCase();
    loadMatches(active.id);
  }, []);

  const handleTargetChange = (next: string) => {
    setTarget(next);
    const active = getActiveCase();
    loadMatches(active.id, next);
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Users className="w-7 h-7 text-cyber-accent" />
            B-Party Detection
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Cross-match target MSISDN against other numbers loaded in the same case
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CaseSelector onChange={(ctx) => { setTarget(''); loadMatches(ctx.id); }} />
          {data?.available_msisdns?.length > 0 && (
            <select
              value={target}
              onChange={(e) => handleTargetChange(e.target.value)}
              className="cyber-input text-sm min-w-[220px]"
            >
              {data.available_msisdns.map((m: string) => (
                <option key={m} value={m}>Target: {m}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
        </div>
      ) : !data?.matches?.length ? (
        <div className="cyber-card-flat p-10 text-center space-y-3">
          <p className="text-sm text-cyber-muted">
            No B-party correlations found yet. Load IPDR/CDR files of both the target and suspected B-party into the same case.
          </p>
          <Link href="/ipdr/upload" className="cyber-btn-primary inline-flex items-center gap-2 text-sm">
            <UploadCloud className="w-4 h-4" /> Upload Multi-Number Files
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.matches.map((m: any) => (
            <div key={m.b_party} className="cyber-card-flat space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-base font-bold font-mono text-white">{m.b_party}</span>
                  <span className="cyber-badge badge-success text-[10px]">Match Score: {m.score}</span>
                </div>
                <div className="flex gap-3 text-xs text-cyber-muted font-mono">
                  <span>CDR Legs: {m.cdr_legs}</span>
                  <span>VOIP Sync: {m.voip_overlaps}</span>
                  <span>Shared IPs: {m.shared_ip_hits}</span>
                </div>
              </div>
              <div className="space-y-1.5 border-t border-cyber-border/50 pt-3">
                {m.evidence.map((ev: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between text-xs bg-cyber-bg px-3 py-2 rounded border border-cyber-border/50">
                    <span className="flex items-center gap-2 text-cyber-text">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-mono text-cyber-accent">{ev.type}</span>
                      <span>{ev.detail}</span>
                    </span>
                    <span className="text-cyber-muted font-mono">{formatDateTime(ev.timestamp)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
