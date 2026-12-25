'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Plus, ArrowUpRight, Loader2 } from 'lucide-react';
import { cn, timeAgo, getStatusColor } from '@/lib/utils';
import { mockEvidence } from '@/data/mock-data';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

function SeverityIndicator({ severity }: { severity?: string }) {
  const s = (severity || 'medium').toLowerCase();
  const color =
    s === 'critical' ? 'bg-[#ef4444]' : s === 'high' ? 'bg-[#eab308]' : s === 'low' ? 'bg-[#22c55e]' : 'bg-[#3b82f6]';
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[#d1d5db]">
      <span className={cn('w-1.5 h-1.5 rounded-full', color)} />
      {s}
    </span>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [cases, setCases] = useState<any[]>([]);
  const [evidenceCount, setEvidenceCount] = useState(mockEvidence.length);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [threatIndicators, setThreatIndicators] = useState<any[]>([]);
  const [threatCount, setThreatCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [investigatorsOpen, setInvestigatorsOpen] = useState(false);
  const investigatorsRef = useRef<HTMLDivElement | null>(null);
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    const loadEvidenceCount = () => {
      const savedEvidence = localStorage.getItem('evidence_list');
      if (!savedEvidence) return;
      try {
        setEvidenceCount(JSON.parse(savedEvidence).length);
      } catch {
        // ignore invalid storage
      }
    };

    loadEvidenceCount();
    window.addEventListener('storage', loadEvidenceCount);

    const fetchData = async () => {
      try {
        const [casesRes, activityRes, iocsRes] = await Promise.all([
          fetch('/api/v1/cases', { cache: 'no-store' }),
          fetch('/api/v1/dashboard/recent-activity', { cache: 'no-store' }),
          fetch('/api/v1/dashboard/threat-indicators', { cache: 'no-store' }),
        ]);

        if (casesRes.ok) setCases(await casesRes.json());
        if (activityRes.ok) setRecentActivity(await activityRes.json());
        if (iocsRes.ok) {
          const iocsData = await iocsRes.json();
          setThreatIndicators(iocsData.items || []);
          setThreatCount(iocsData.total || 0);
        }
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = backendUrl
      ? `${backendUrl.startsWith('https') ? 'wss:' : 'ws:'}//${backendUrl.replace(/^https?:\/\//, '')}/api/v1/ws/dashboard`
      : `${wsProtocol}//${window.location.host}/api/v1/ws/dashboard`;

    try {
      ws.current = new WebSocket(wsUrl);
      ws.current.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.event_type === 'NEW_THREAT') {
            setThreatIndicators((prev) => [payload.data, ...prev].slice(0, 10));
            setThreatCount((c) => c + 1);
          } else if (payload.event_type === 'NEW_ACTIVITY') {
            setRecentActivity((prev) => [payload.data, ...prev].slice(0, 8));
          } else if (payload.event_type === 'CASE_UPDATED') {
            fetch('/api/v1/cases', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => d && setCases(d));
          }
        } catch {
          // ignore malformed ws message
        }
      };
    } catch {
      // ignore ws init failure
    }

    return () => {
      window.removeEventListener('storage', loadEvidenceCount);
      if (ws.current) ws.current.close();
    };
  }, []);

  useEffect(() => {
    if (!investigatorsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (investigatorsRef.current && !investigatorsRef.current.contains(e.target as Node)) {
        setInvestigatorsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInvestigatorsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [investigatorsOpen]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex items-center gap-2.5 text-xs font-mono text-[#9ca3af]">
          <Loader2 className="w-4 h-4 animate-spin text-[#3b82f6]" />
          <span>Loading operational data...</span>
        </div>
      </div>
    );
  }

  const activeCases = cases.filter((c) => c.status !== 'closed' && c.status !== 'archived');
  const closedCount = cases.filter((c) => c.status === 'closed').length;
  const totalCases = cases.length;

  const uniqueAnalystsMap = new Map<string, string>();
  cases.forEach((c) => {
    if (c.lead_investigator) uniqueAnalystsMap.set(c.lead_investigator.id, c.lead_investigator.full_name);
    if (c.assigned_analysts) {
      c.assigned_analysts.forEach((a: any) => uniqueAnalystsMap.set(a.id, a.full_name));
    }
  });
  const analystsOnline = Array.from(uniqueAnalystsMap.entries()).map(([id, name]) => ({ id, name }));

  const criticalCount = cases.filter((c) => c.severity === 'critical').length;
  const highCount = cases.filter((c) => c.severity === 'high').length;
  const mediumCount = cases.filter((c) => c.severity === 'medium').length;
  const lowCount = cases.filter((c) => c.severity === 'low').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#1f232d]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">Operations Overview</h1>
          <p className="text-xs text-[#9ca3af] mt-0.5">
            Active investigations, evidence vault totals, and live threat indicators
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative" ref={investigatorsRef}>
            <button
              type="button"
              onClick={() => setInvestigatorsOpen((o) => !o)}
              aria-expanded={investigatorsOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0f1116] hover:bg-[#161922] border border-[#1f232d] hover:border-[#2a303d] rounded-md text-xs font-mono text-[#9ca3af] hover:text-white transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e]" />
              <span>{analystsOnline.length || 3} Investigators</span>
            </button>
            {investigatorsOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-56 bg-[#0f1116] border border-[#1f232d] rounded-md shadow-xl overflow-hidden py-1 z-50">
                <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#6b7280] border-b border-[#1f232d]">
                  Active Investigators
                </div>
                {analystsOnline.length > 0 ? (
                  analystsOnline.map((a) => (
                    <Link
                      key={a.id}
                      href={`/cases?q=${encodeURIComponent(a.name)}`}
                      onClick={() => setInvestigatorsOpen(false)}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-[#d1d5db] hover:bg-[#161922] hover:text-white transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] shrink-0" />
                        <span className="truncate">{a.name}</span>
                      </span>
                      <ArrowUpRight className="w-3 h-3 text-[#6b7280] shrink-0" />
                    </Link>
                  ))
                ) : (
                  <div className="px-3 py-2 text-xs text-[#6b7280]">No active investigators</div>
                )}
                <Link
                  href="/admin"
                  onClick={() => setInvestigatorsOpen(false)}
                  className="flex items-center justify-between px-3 py-2 text-xs font-medium text-[#3b82f6] hover:bg-[#161922] border-t border-[#1f232d] transition-colors"
                >
                  <span>Manage Team</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>

          <Link href="/cases?new=true" className="cyber-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" />
            New Case
          </Link>
        </div>
      </div>

      {/* Unified 4-Column Summary Strip (Real Counts Only) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#1f232d] bg-[#0f1116] rounded-md divide-y lg:divide-y-0 lg:divide-x divide-[#1f232d]">
        {[
          { label: 'Active Cases', value: activeCases.length, sub: `${totalCases} total registered`, href: '/cases?status=active' },
          { label: 'Evidence Artifacts', value: evidenceCount, sub: 'Stored in Evidence Vault', href: '/evidence' },
          { label: 'Threat Indicators', value: threatCount, sub: 'Correlated IOCs', href: '#threat-indicators' },
          { label: 'Closed Cases', value: closedCount, sub: 'Completed investigations', href: '/cases' },
        ].map((item) => (
          <Link key={item.label} href={item.href} className="p-4 hover:bg-[#13161d] transition-colors block">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#6b7280]">{item.label}</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-white mt-1">{item.value}</div>
            <div className="text-[11px] text-[#9ca3af] mt-0.5">{item.sub}</div>
          </Link>
        ))}
      </div>

      {/* Primary Row: Active Cases Table + Audit Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-[#0f1116] border border-[#1f232d] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1f232d] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Active Cases</h2>
            <Link href="/cases?status=active" className="text-xs text-[#3b82f6] hover:text-[#60a5fa] inline-flex items-center gap-1">
              View all <ArrowUpRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1f232d] bg-[#0c0e13] font-mono text-[10px] uppercase tracking-wider text-[#6b7280]">
                  <th className="py-2.5 px-4 font-medium">Case #</th>
                  <th className="py-2.5 px-4 font-medium">Title</th>
                  <th className="py-2.5 px-4 font-medium">Severity</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Evidence</th>
                  <th className="py-2.5 px-4 font-medium">Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f232d]">
                {activeCases.slice(0, 6).map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/cases/${c.id}`)}
                    className="hover:bg-[#161922] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-mono text-[#60a5fa] whitespace-nowrap">{c.case_number}</td>
                    <td className="py-2.5 px-4 text-[#ededef] font-medium max-w-[200px] truncate">{c.title}</td>
                    <td className="py-2.5 px-4 whitespace-nowrap"><SeverityIndicator severity={c.severity} /></td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className={cn('cyber-badge text-[10px]', getStatusColor(c.status))}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#9ca3af]">{c.evidence_count}</td>
                    <td className="py-2.5 px-4 text-[#9ca3af] whitespace-nowrap">{c.lead_investigator?.full_name || 'Unassigned'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit & Activity Feed */}
        <div className="lg:col-span-5 bg-[#0f1116] border border-[#1f232d] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1f232d] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Audit Log</h2>
            <span className="font-mono text-[11px] text-[#6b7280]">{recentActivity.length} events</span>
          </div>
          <div className="divide-y divide-[#1f232d]">
            {recentActivity.slice(0, 6).map((log) => (
              <div key={log.id} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-medium text-white">{log.user_name}</span>{' '}
                  <span className="text-[#9ca3af]">{log.details}</span>
                </div>
                <span className="font-mono text-[10px] text-[#6b7280] whitespace-nowrap flex-shrink-0">
                  {timeAgo(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Threat Indicators Table + Severity Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div id="threat-indicators" className="lg:col-span-7 bg-[#0f1116] border border-[#1f232d] rounded-md overflow-hidden scroll-mt-6">
          <div className="px-4 py-3 border-b border-[#1f232d] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Threat Indicators</h2>
            <span className="font-mono text-[11px] text-[#6b7280]">{threatIndicators.length} active IOCs</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1f232d] bg-[#0c0e13] font-mono text-[10px] uppercase tracking-wider text-[#6b7280]">
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium">Indicator</th>
                  <th className="py-2.5 px-4 font-medium text-right">Severity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f232d]">
                {threatIndicators.map((ioc) => (
                  <tr key={ioc.id} className="hover:bg-[#161922] transition-colors">
                    <td className="py-2 px-4 whitespace-nowrap">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#161922] border border-[#2d3342] text-[#9ca3af]">
                        {ioc.ioc_type.replace('hash_', '')}
                      </span>
                    </td>
                    <td className="py-2 px-4 font-mono text-[#ededef] truncate max-w-[320px]">{ioc.value}</td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <SeverityIndicator severity={ioc.severity} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0f1116] border border-[#1f232d] rounded-md p-4 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#1f232d]">
            <h2 className="text-sm font-semibold text-white">Severity Distribution</h2>
            <span className="font-mono text-[11px] text-[#6b7280]">{totalCases} cases</span>
          </div>

          <div className="space-y-3">
            {[
              { label: 'Critical', count: criticalCount, color: 'bg-[#ef4444]' },
              { label: 'High', count: highCount, color: 'bg-[#eab308]' },
              { label: 'Medium', count: mediumCount, color: 'bg-[#3b82f6]' },
              { label: 'Low', count: lowCount, color: 'bg-[#6b7280]' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9ca3af]">{item.label}</span>
                  <span className="font-mono tabular-nums text-white">{item.count}</span>
                </div>
                <div className="w-full h-1.5 bg-[#090a0d] rounded overflow-hidden">
                  <div
                    className={cn('h-full rounded', item.color)}
                    style={{ width: `${totalCases > 0 ? (item.count / totalCases) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
