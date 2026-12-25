'use client';

import React, { useEffect, useState } from 'react';
import { getActiveCase, setActiveCase, ACTIVE_CASE_EVENT, DEFAULT_ACTIVE_CASE, ActiveCaseContext } from '@/lib/case-context';

interface CaseSelectorProps {
  onChange?: (ctx: ActiveCaseContext) => void;
  className?: string;
}

export const IPDR_DATA_CHANGED_EVENT = 'ciip_ipdr_data_changed';

export default function CaseSelector({ onChange, className = '' }: CaseSelectorProps) {
  const [casesList, setCasesList] = useState<any[]>([]);
  const [overview, setOverview] = useState<Record<string, { total_records: number; unique_msisdns: number }>>({});
  const [activeId, setActiveId] = useState(DEFAULT_ACTIVE_CASE.id);

  const loadData = () => {
    Promise.all([
      fetch('/api/v1/cases', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])),
      fetch('/api/v1/ipdr/cases-overview', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})),
    ])
      .then(([list, ov]) => {
        if (Array.isArray(list)) setCasesList(list);
        if (ov && typeof ov === 'object') setOverview(ov as any);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setActiveId(getActiveCase().id);
    loadData();

    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ActiveCaseContext>).detail;
      if (detail?.id) setActiveId(detail.id);
    };
    const refreshHandler = () => loadData();
    window.addEventListener(ACTIVE_CASE_EVENT, handler);
    window.addEventListener(IPDR_DATA_CHANGED_EVENT, refreshHandler);
    return () => {
      window.removeEventListener(ACTIVE_CASE_EVENT, handler);
      window.removeEventListener(IPDR_DATA_CHANGED_EVENT, refreshHandler);
    };
  }, []);

  const handleSelect = (nextId: string) => {
    const found = casesList.find((c) => c.id === nextId);
    const ctx: ActiveCaseContext = found
      ? {
          id: found.id,
          case_number: found.case_number,
          title: found.title,
          investigator: found.lead_investigator?.full_name || 'Investigator',
        }
      : { ...DEFAULT_ACTIVE_CASE, id: nextId };
    setActiveId(ctx.id);
    setActiveCase(ctx);
    onChange?.(ctx);
  };

  if (casesList.length === 0) return null;

  return (
    <select
      value={activeId}
      onChange={(e) => handleSelect(e.target.value)}
      className={`cyber-input text-xs py-2 min-w-[230px] ${className}`}
      title="Select Active Case"
    >
      {casesList.map((c) => {
        const cnt = overview[c.id]?.total_records || 0;
        return (
          <option key={c.id} value={c.id}>
            {c.case_number} — {c.title.slice(0, 20)} ({cnt.toLocaleString()} rec)
          </option>
        );
      })}
    </select>
  );
}
