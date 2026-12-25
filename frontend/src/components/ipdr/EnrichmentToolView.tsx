'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, RefreshCw } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import toast from 'react-hot-toast';

export interface ColumnDef {
  key: string;
  label: string;
  render?: (val: any, row: any) => React.ReactNode;
}

interface EnrichmentToolViewProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  endpoint: (caseId: string) => string;
  method?: 'GET' | 'POST';
  actionLabel?: string;
  itemsKey?: string;
  columns: ColumnDef[];
  emptyMessage?: string;
}

export default function EnrichmentToolView({
  title,
  subtitle,
  icon,
  endpoint,
  method = 'GET',
  actionLabel,
  itemsKey = 'items',
  columns,
  emptyMessage = 'No records found for this view in the active case.',
}: EnrichmentToolViewProps) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(method === 'GET');
  const [running, setRunning] = useState(false);

  const fetchData = async (isAction = false, overrideCaseId?: string) => {
    const activeId = overrideCaseId || getActiveCase().id;
    if (isAction) setRunning(true);
    else setLoading(true);
    try {
      const res = await fetch(endpoint(activeId), { method, cache: 'no-store' });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data = await res.json();
      setItems(data[itemsKey] || []);
      if (isAction) toast.success(`${title} completed (${(data[itemsKey] || []).length} results)`);
    } catch (e: any) {
      toast.error(e?.message || `Failed to run ${title}`);
    } finally {
      setLoading(false);
      setRunning(false);
    }
  };

  useEffect(() => {
    if (method === 'GET') {
      fetchData(false);
    } else {
      // Trigger initial POST or load? For action buttons, let user click or auto-load cleanly
      fetchData(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            {icon}
            {title}
          </h1>
          <p className="text-sm text-cyber-muted mt-1">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CaseSelector onChange={(ctx) => fetchData(false, ctx.id)} />
          {actionLabel && (
            <button
              onClick={() => fetchData(true)}
              disabled={running}
              className="cyber-btn-primary text-sm flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${running ? 'animate-spin' : ''}`} />
              {running ? 'Running...' : actionLabel}
            </button>
          )}
          <Link href="/ipdr/upload" className="cyber-btn-secondary text-sm">
            Upload Data
          </Link>
        </div>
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
                  {columns.map((c) => (
                    <th key={c.key} className="py-3 px-4">{c.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-cyber-border/50">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} className="py-10 text-center text-cyber-muted">
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  items.map((row, idx) => (
                    <tr key={row.id || row.ip || idx} className="hover:bg-cyber-surface/40">
                      {columns.map((c) => (
                        <td key={c.key} className="py-3 px-4 text-cyber-text">
                          {c.render ? c.render(row[c.key], row) : (row[c.key] ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
