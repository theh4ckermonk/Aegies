'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Smartphone, AlertTriangle, UploadCloud, Loader2, ArrowRight } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import { formatDateTime } from '@/lib/utils';

export default function IPDRDeviceChangePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadChanges = (caseId: string) => {
    setLoading(true);
    fetch(`/api/v1/ipdr/cases/${caseId}/device-change`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadChanges(getActiveCase().id);
  }, []);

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
            <Smartphone className="w-7 h-7 text-cyber-accent" />
            Device Change
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Detects handset (IMEI) and SIM (IMSI) switches per subscriber with exact switch timestamps
          </p>
        </div>
        <CaseSelector onChange={(ctx) => loadChanges(ctx.id)} />
      </div>

      {data?.jio_without_imei && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            Jio IPDR files were detected without IMEI columns. Handset (IMEI) changes require Airtel, Vi, or CDR files that carry IMEI.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Detected Switches</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{data?.total_changes || 0}</p>
        </div>
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Unique IMEIs</p>
          <p className="text-2xl font-bold text-cyan-400 mt-1">{data?.unique_imeis || 0}</p>
        </div>
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Unique IMSIs</p>
          <p className="text-2xl font-bold text-purple-400 mt-1">{data?.unique_imsis || 0}</p>
        </div>
      </div>

      <div className="cyber-card-flat overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cyber-surface/70 text-cyber-muted uppercase border-b border-cyber-border">
              <tr>
                <th className="py-3 px-4">Subscriber</th>
                <th className="py-3 px-4">Change Type</th>
                <th className="py-3 px-4">Previous</th>
                <th className="py-3 px-4">New</th>
                <th className="py-3 px-4">Switch Time</th>
                <th className="py-3 px-4">Cell ID</th>
                <th className="py-3 px-4">Operator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyber-border/50">
              {!data?.changes?.length ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-cyber-muted">
                    No IMEI or IMSI changes detected in the loaded case records.{' '}
                    <Link href="/ipdr/upload" className="text-cyber-accent hover:underline inline-flex items-center gap-1 ml-1">
                      <UploadCloud className="w-3.5 h-3.5" /> Upload files
                    </Link>
                  </td>
                </tr>
              ) : (
                data.changes.map((ch: any, idx: number) => (
                  <tr key={idx} className="hover:bg-cyber-surface/40">
                    <td className="py-3 px-4 font-mono text-white">{ch.msisdn}</td>
                    <td className="py-3 px-4">
                      <span className="cyber-badge badge-warning text-[10px]">{ch.change_type}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-cyber-muted">{ch.previous_value}</td>
                    <td className="py-3 px-4 font-mono text-emerald-400 flex items-center gap-1">
                      <ArrowRight className="w-3 h-3" /> {ch.new_value}
                    </td>
                    <td className="py-3 px-4 text-cyber-muted">{formatDateTime(ch.timestamp)}</td>
                    <td className="py-3 px-4 font-mono text-cyber-muted">{ch.cell_id || '-'}</td>
                    <td className="py-3 px-4 uppercase font-mono text-cyber-accent">{ch.operator || '-'}</td>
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
