'use client';

import React, { useEffect, useState } from 'react';
import { Clock, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import { cn, formatDateTime } from '@/lib/utils';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'voip', label: 'VOIP' },
  { id: 'vpn', label: 'VPN' },
  { id: 'apps', label: 'Apps' },
  { id: 'web', label: 'Web' },
  { id: 'other', label: 'Other' },
];

export default function IPDRTimelinePage() {
  const [data, setData] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const active = getActiveCase();
    fetch(`/api/v1/ipdr/cases/${active.id}/timeline?page=${page}&limit=500&category=${category}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [page, category]);

  const counts = data?.counts || {};
  const items = data?.items || [];
  const total = data?.total || 0;

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Clock className="w-7 h-7 text-cyber-accent" />
          Timeline
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Every event in chronological order (oldest first, 500 per page) with whole-case category counts
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => { setCategory(c.id); setPage(1); }}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-2',
              category === c.id
                ? 'bg-cyber-accent/15 text-cyber-accent border-cyber-accent/40'
                : 'bg-cyber-surface text-cyber-muted border-cyber-border hover:text-white'
            )}
          >
            <span>{c.label}</span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cyber-bg">
              {(counts[c.id] ?? 0).toLocaleString()}
            </span>
          </button>
        ))}
      </div>

      <div className="cyber-card-flat overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-cyber-surface/70 text-cyber-muted uppercase border-b border-cyber-border">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">MSISDN</th>
                  <th className="py-3 px-4">Destination</th>
                  <th className="py-3 px-4">App / Service</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Duration</th>
                  <th className="py-3 px-4">Cell ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cyber-border/50">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-cyber-muted">No timeline events found.</td>
                  </tr>
                ) : (
                  items.map((ev: any) => (
                    <tr key={ev.id} className="hover:bg-cyber-surface/40">
                      <td className="py-2.5 px-4 font-mono text-cyber-muted">{formatDateTime(ev.timestamp)}</td>
                      <td className="py-2.5 px-4 font-mono text-white">{ev.msisdn}</td>
                      <td className="py-2.5 px-4 font-mono text-cyan-300">
                        {ev.destination}{ev.destination_port ? `:${ev.destination_port}` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-cyber-text">{ev.app_name}</td>
                      <td className="py-2.5 px-4"><span className="cyber-badge badge-info text-[10px]">{ev.app_category}</span></td>
                      <td className="py-2.5 px-4 font-mono">{ev.duration_seconds}s</td>
                      <td className="py-2.5 px-4 font-mono text-cyber-muted">{ev.cell_id || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between px-4 py-3 border-t border-cyber-border text-xs text-cyber-muted">
          <span>Showing {items.length} of {total.toLocaleString()} events</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded border border-cyber-border bg-cyber-bg disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="font-mono">Page {page}</span>
            <button
              disabled={page * 500 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 rounded border border-cyber-border bg-cyber-bg disabled:opacity-40 flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
