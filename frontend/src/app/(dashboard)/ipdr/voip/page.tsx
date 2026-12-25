'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { PhoneCall, UploadCloud, Loader2, Shield } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import { formatDateTime } from '@/lib/utils';

export default function IPDRVoipPage() {
  const [data, setData] = useState<any>(null);
  const [appFilter, setAppFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadVoip = (caseId: string) => {
    setLoading(true);
    fetch(`/api/v1/ipdr/cases/${caseId}/voip`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadVoip(getActiveCase().id);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
      </div>
    );
  }

  const calls = (data?.calls || []).filter((c: any) => appFilter === 'all' || c.app_name === appFilter);

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <PhoneCall className="w-7 h-7 text-cyber-accent" />
            VOIP Analysis
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Internet voice & video calls (WhatsApp, Instagram, Telegram, Google Meet, Zoom, SIP)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CaseSelector onChange={(ctx) => loadVoip(ctx.id)} />
          <select
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
            className="cyber-input text-sm min-w-[200px]"
          >
            <option value="all">All VOIP Apps ({data?.total_voip_calls || 0})</option>
            {(data?.by_app || []).map((a: any) => (
              <option key={a.app} value={a.app}>
                {a.app} ({a.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {data?.by_app?.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {data.by_app.map((a: any) => (
            <div key={a.app} className="cyber-card-flat">
              <p className="text-xs text-cyber-muted">{a.app}</p>
              <p className="text-2xl font-bold text-purple-400 mt-1">{a.count}</p>
            </div>
          ))}
        </div>
      )}

      <div className="cyber-card-flat overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cyber-surface/70 text-cyber-muted uppercase border-b border-cyber-border">
              <tr>
                <th className="py-3 px-4">Subscriber</th>
                <th className="py-3 px-4">App / Service</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Destination Network</th>
                <th className="py-3 px-4">Protocol</th>
                <th className="py-3 px-4">Operator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyber-border/50">
              {calls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-cyber-muted">
                    No VOIP sessions detected in the active case yet.{' '}
                    <Link href="/ipdr/upload" className="text-cyber-accent hover:underline inline-flex items-center gap-1 ml-1">
                      <UploadCloud className="w-3.5 h-3.5" /> Upload IPDR files
                    </Link>
                  </td>
                </tr>
              ) : (
                calls.map((c: any) => (
                  <tr key={c.id} className="hover:bg-cyber-surface/40">
                    <td className="py-3 px-4 font-mono text-white">{c.msisdn}</td>
                    <td className="py-3 px-4">
                      <span className="cyber-badge badge-purple text-[10px]">{c.app_name}</span>
                    </td>
                    <td className="py-3 px-4 text-cyber-muted">{formatDateTime(c.timestamp)}</td>
                    <td className="py-3 px-4 font-mono text-cyber-text">{c.duration_seconds}s</td>
                    <td className="py-3 px-4 font-mono text-cyan-300">
                      {c.destination_ip || '-'}{c.destination_port ? `:${c.destination_port}` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono text-cyber-muted">{c.protocol || '-'}</td>
                    <td className="py-3 px-4 uppercase font-mono text-cyber-accent">{c.operator || '-'}</td>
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
