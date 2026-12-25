'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Wifi, WifiOff, ChevronDown, X, ExternalLink, FolderOpen } from 'lucide-react';
import { cn, timeAgo } from '@/lib/utils';
import { currentUser, mockCases, mockEvidence, mockIOCs, mockEntities } from '@/data/mock-data';
import { getActiveCase, ACTIVE_CASE_EVENT, DEFAULT_ACTIVE_CASE, ActiveCaseContext } from '@/lib/case-context';

const PAGE_SHORTCUTS = [
  { type: 'PAGE', title: 'Reports', id: 'page-reports', link: '/reports' },
  { type: 'PAGE', title: 'Upload Data (IPDR)', id: 'page-ipdr-upload', link: '/ipdr/upload' },
  { type: 'PAGE', title: 'IPDR Analyzer Dashboard', id: 'page-ipdr', link: '/ipdr' },
  { type: 'PAGE', title: 'Evidence Vault', id: 'page-evidence', link: '/evidence' },
  { type: 'PAGE', title: 'Timeline', id: 'page-timeline', link: '/timeline' },
  { type: 'PAGE', title: 'OSINT Lab', id: 'page-osint', link: '/osint' },
  { type: 'PAGE', title: 'Cases', id: 'page-cases', link: '/cases' },
];

export default function TopBar() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveCases, setLiveCases] = useState<any[]>(mockCases);
  const [liveEvidence, setLiveEvidence] = useState<any[]>(mockEvidence);
  const [activeCase, setActiveCaseState] = useState<ActiveCaseContext>(DEFAULT_ACTIVE_CASE);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    setActiveCaseState(getActiveCase());
    const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
    fetch(`${backendBase}/api/v1/cases`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setLiveCases(data);
      })
      .catch(() => {});
    fetch(`${backendBase}/api/v1/evidence`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setLiveEvidence(data);
      })
      .catch(() => {});
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ActiveCaseContext>).detail;
      if (detail) setActiveCaseState(detail);
    };
    const keyHandler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      }
    };
    window.addEventListener(ACTIVE_CASE_EVENT, handler);
    window.addEventListener('keydown', keyHandler);
    return () => {
      window.removeEventListener(ACTIVE_CASE_EVENT, handler);
      window.removeEventListener('keydown', keyHandler);
    };
  }, []);

  // Compute search results dynamically
  const results = React.useMemo(() => {
    if (!searchQuery) return [];
    const lowerQ = searchQuery.toLowerCase();
    const matched: any[] = [];

    // Search Page Shortcuts (e.g. "Reports", "Upload Data")
    PAGE_SHORTCUTS.filter(p => p.title.toLowerCase().includes(lowerQ))
      .slice(0, 2).forEach(p => matched.push(p));

    // Search Cases (live)
    liveCases.filter(c => c.title?.toLowerCase().includes(lowerQ) || c.case_number?.toLowerCase().includes(lowerQ))
      .slice(0, 3).forEach(c => matched.push({ type: 'CASE', title: `${c.case_number} — ${c.title}`, id: c.id, link: `/cases/${c.id}` }));
    
    // Search Evidence (live)
    liveEvidence.filter(e => e.file_name?.toLowerCase().includes(lowerQ) || e.evidence_number?.toLowerCase().includes(lowerQ))
      .slice(0, 2).forEach(e => matched.push({ type: 'EVIDENCE', title: e.file_name, id: e.id, link: `/evidence?id=${e.id}` }));
      
    // Search IOCs
    mockIOCs.filter(i => i.value?.toLowerCase().includes(lowerQ))
      .slice(0, 2).forEach(i => matched.push({ type: 'IOC', title: i.value, id: i.id, link: `/cases/${i.case_id}?tab=iocs` }));
      
    // Search Entities
    mockEntities.filter(e => e.value?.toLowerCase().includes(lowerQ) || e.entity_type?.toLowerCase().includes(lowerQ))
      .slice(0, 2).forEach(e => matched.push({ type: 'ENTITY', title: e.value, id: e.id, link: `/cases/${e.case_id}?tab=entities` }));

    return matched.slice(0, 5);
  }, [searchQuery, liveCases, liveEvidence]);

  const handleSelect = (link: string) => {
    setSearchOpen(false);
    setSearchQuery('');
    router.push(link);
  };

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0c0e13] border-b border-[#1f232d] flex items-center justify-between px-6">
      {/* Left: Breadcrumb area */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="status-dot status-dot-active" />
          <span className="text-[11px] font-mono text-[#9ca3af] uppercase tracking-wider">Online</span>
        </div>
        <div className="h-4 w-px bg-cyber-border" />
        <button
          onClick={() => router.push(`/cases/${activeCase.id}`)}
          className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md bg-cyber-card/70 border border-cyber-border hover:border-cyber-accent/40 transition-colors"
          title="Active Investigation Case"
        >
          <FolderOpen className="w-3.5 h-3.5 text-cyber-accent" />
          <span className="text-xs font-mono text-cyber-accent">{activeCase.case_number}</span>
          <span className="text-xs text-cyber-muted">· {activeCase.investigator}</span>
        </button>
      </div>

      {/* Center: Global Search */}
      <div className="flex-1 max-w-xl mx-8">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
          <input
            ref={searchInputRef}
            type="text"
            aria-label="Search cases, evidence, IPs, hashes, and IOCs"
            placeholder="Search cases, evidence, IPs, hashes, IOCs..."
            className="w-full bg-[#090a0d] border border-[#1f232d] rounded-md pl-10 pr-14 py-1.5 text-sm text-cyber-text placeholder-cyber-muted focus:outline-none focus:ring-1 focus:ring-[#3b82f6]/40 focus:border-[#3b82f6] transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchOpen(false);
                searchInputRef.current?.blur();
              } else if (e.key === 'Enter' && results.length > 0) {
                e.preventDefault();
                handleSelect(results[0].link);
              }
            }}
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-cyber-muted bg-[#13161d] px-1.5 py-0.5 rounded border border-[#1f232d]">
            ⌘K
          </kbd>

          {/* Search Results Dropdown */}
          {searchOpen && searchQuery && (
            <div role="listbox" className="absolute top-full left-0 right-0 mt-2 bg-[#0f1116] border border-[#1f232d] rounded-md shadow-xl overflow-hidden">
              <div className="p-2.5 border-b border-[#1f232d]">
                <p className="text-[11px] font-mono text-cyber-muted">Results for &quot;{searchQuery}&quot;</p>
              </div>
              <div className="p-1.5 space-y-0.5">
                {results.length > 0 ? results.map((res, i) => (
                  <button
                    key={`${res.type}-${res.id}-${i}`}
                    type="button"
                    role="option"
                    aria-selected={i === 0}
                    onMouseDown={() => handleSelect(res.link)}
                    className="w-full text-left flex items-center gap-3 px-3 py-2 rounded hover:bg-[#161922] cursor-pointer"
                  >
                    <span className={cn(
                      "cyber-badge text-[10px]", 
                      res.type === 'CASE' ? 'badge-info' : 
                      res.type === 'EVIDENCE' ? 'badge-cyan' : 
                      res.type === 'IOC' ? 'badge-purple' : 'badge-warning'
                    )}>{res.type}</span>
                    <span className="text-sm text-cyber-text truncate">{res.title}</span>
                  </button>
                )) : (
                  <div className="px-3 py-4 text-center text-sm text-cyber-muted">
                    No results found
                  </div>
                )}
              </div>
              <div className="p-2 border-t border-[#1f232d]">
                <button
                  type="button"
                  onMouseDown={() => handleSelect(results[0]?.link || '/cases')}
                  className="w-full text-center text-xs text-[#3b82f6] hover:text-[#60a5fa] py-1"
                >
                  Open top match →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* Divider */}
        <div className="h-6 w-px bg-cyber-border" />

        {/* User badge */}
        <div className="flex items-center gap-2.5 px-2 py-1 rounded-md">
          <div className="w-7 h-7 bg-[#161922] border border-[#2d3342] rounded-md flex items-center justify-center">
            <span className="text-[11px] font-mono font-medium text-[#d1d5db]">
              {currentUser.full_name.split(' ').map(n => n[0]).join('')}
            </span>
          </div>
          <div className="hidden lg:block">
            <p className="text-xs font-medium text-cyber-text leading-tight">{currentUser.full_name}</p>
            <p className="text-[10px] font-mono text-cyber-muted">{currentUser.badge_number}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
