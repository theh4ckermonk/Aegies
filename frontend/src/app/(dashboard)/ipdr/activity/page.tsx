'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Activity, Users, Clock, ArrowUpDown, UploadCloud, Loader2 } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import { cn, formatDateTime } from '@/lib/utils';

export default function IPDRActivityPage() {
  const [data, setData] = useState<any>(null);
  const [selectedMsisdn, setSelectedMsisdn] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadActivity = (caseId: string) => {
    setLoading(true);
    fetch(`/api/v1/ipdr/cases/${caseId}/activity`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setData(d);
        setSelectedMsisdn(d?.selected?.msisdn || '');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadActivity(getActiveCase().id);
  }, []);

  const currentSub =
    data?.subscribers?.find((s: any) => s.msisdn === selectedMsisdn) || data?.selected || null;

  const maxHour = currentSub
    ? Math.max(1, ...(currentSub.hourly as number[]))
    : 1;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Activity className="w-7 h-7 text-cyber-accent" />
            Activity Analysis
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Per-subscriber hourly activity and most-used services
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CaseSelector onChange={(ctx) => loadActivity(ctx.id)} />
          {data?.subscribers?.length > 0 && (
            <select
              value={selectedMsisdn}
              onChange={(e) => setSelectedMsisdn(e.target.value)}
              className="cyber-input text-sm min-w-[220px]"
            >
              {data.subscribers.map((s: any) => (
                <option key={s.msisdn} value={s.msisdn}>
                  {s.msisdn} ({s.total_records} records)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {!currentSub ? (
        <div className="cyber-card-flat p-10 text-center space-y-3">
          <p className="text-sm text-cyber-muted">No IPDR/CDR records loaded in the active case yet.</p>
          <Link href="/ipdr/upload" className="cyber-btn-primary inline-flex items-center gap-2 text-sm">
            <UploadCloud className="w-4 h-4" /> Upload Data
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="cyber-card-flat">
              <p className="text-[10px] text-cyber-muted uppercase">Subscriber</p>
              <p className="text-lg font-bold font-mono text-white mt-1 truncate">{currentSub.msisdn}</p>
            </div>
            <div className="cyber-card-flat">
              <p className="text-[10px] text-cyber-muted uppercase">Total Sessions / Calls</p>
              <p className="text-lg font-bold text-cyan-400 mt-1">{currentSub.total_records.toLocaleString()}</p>
            </div>
            <div className="cyber-card-flat">
              <p className="text-[10px] text-cyber-muted uppercase">Total Duration</p>
              <p className="text-lg font-bold text-amber-400 mt-1">{Math.round(currentSub.total_duration / 60)}m</p>
            </div>
            <div className="cyber-card-flat">
              <p className="text-[10px] text-cyber-muted uppercase">Data Volume (UL / DL)</p>
              <p className="text-lg font-bold text-purple-400 mt-1">
                {Math.round((currentSub.bytes_up + currentSub.bytes_down) / 1024)} KB
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 cyber-card-flat">
              <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyber-accent" />
                24-Hour Activity Distribution
              </h2>
              <div className="flex items-end gap-1.5 h-48 pt-4">
                {(currentSub.hourly as number[]).map((cnt, hr) => (
                  <div key={hr} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <div
                      className={cn(
                        'w-full rounded-t transition-all',
                        hr >= 22 || hr <= 5 ? 'bg-amber-500/70' : 'bg-cyan-500/70'
                      )}
                      style={{ height: `${Math.max(4, (cnt / maxHour) * 100)}%` }}
                      title={`${hr}:00 — ${cnt} events`}
                    />
                    <span className="text-[9px] text-cyber-muted font-mono">{hr}</span>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-cyber-muted mt-3">
                First seen: {formatDateTime(currentSub.first_seen)} · Last seen: {formatDateTime(currentSub.last_seen)}
              </p>
            </div>

            <div className="cyber-card-flat">
              <h2 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                <ArrowUpDown className="w-4 h-4 text-cyber-accent" />
                Most Used Services
              </h2>
              <div className="space-y-3">
                {currentSub.top_services.map((s: any) => (
                  <div key={s.service} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-cyber-text">{s.service}</span>
                      <span className="font-mono text-cyber-accent">{s.count}</span>
                    </div>
                    <div className="w-full h-1.5 bg-cyber-surface rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyber-accent rounded-full"
                        style={{ width: `${(s.count / Math.max(1, currentSub.total_records)) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
