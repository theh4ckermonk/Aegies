'use client';

import React, { useEffect, useState } from 'react';
import { GitCompare, Loader2, CheckCircle2 } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import { formatDateTime } from '@/lib/utils';

export default function IPDRCorrelationPage() {
  const [data, setData] = useState<any>(null);
  const [msisdnA, setMsisdnA] = useState('');
  const [msisdnB, setMsisdnB] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (a?: string, b?: string) => {
    setLoading(true);
    const active = getActiveCase();
    const params = new URLSearchParams();
    if (a) params.set('msisdn_a', a);
    if (b) params.set('msisdn_b', b);
    fetch(`/api/v1/ipdr/cases/${active.id}/correlation?${params.toString()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        if (d?.msisdn_a && !a) setMsisdnA(d.msisdn_a);
        if (d?.msisdn_b && !b) setMsisdnB(d.msisdn_b);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <GitCompare className="w-7 h-7 text-cyber-accent" />
            Correlation Engine
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Compare two numbers to inspect synchronized VOIP calls, shared endpoints, and direct legs
          </p>
        </div>

        {data?.available_msisdns?.length >= 2 && (
          <div className="flex items-center gap-2">
            <select
              value={msisdnA}
              onChange={(e) => { setMsisdnA(e.target.value); load(e.target.value, msisdnB); }}
              className="cyber-input text-xs"
            >
              {data.available_msisdns.map((m: string) => <option key={m} value={m}>{m}</option>)}
            </select>
            <span className="text-xs text-cyber-muted">vs</span>
            <select
              value={msisdnB}
              onChange={(e) => { setMsisdnB(e.target.value); load(msisdnA, e.target.value); }}
              className="cyber-input text-xs"
            >
              {data.available_msisdns.map((m: string) => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
        </div>
      ) : !data?.events?.length ? (
        <div className="cyber-card-flat p-10 text-center text-sm text-cyber-muted">
          No synchronized contact evidence found between the selected pair. Load files of at least two numbers into the same case.
        </div>
      ) : (
        <div className="space-y-3">
          {data.events.map((ev: any, idx: number) => (
            <div key={idx} className="cyber-card-flat flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-mono text-cyber-accent">{ev.type} (Δ{ev.delta_seconds}s)</p>
                  <p className="text-sm text-white mt-0.5">{ev.detail}</p>
                </div>
              </div>
              <span className="text-xs font-mono text-cyber-muted">{formatDateTime(ev.timestamp_a)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
