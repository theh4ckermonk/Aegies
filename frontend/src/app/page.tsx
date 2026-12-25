'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Menu, X, Plus, ShieldCheck, Cpu, GitBranch, FileCheck2,
  Search, Play, Pause, ArrowUpRight, Star
} from 'lucide-react';

function DiagonalArrow({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 9.5L9.5 2.5M9.5 2.5H4M9.5 2.5V8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
      />
    </svg>
  );
}

function StatusChip({
  status,
  label,
}: {
  status: 'PASS' | 'WARN' | 'ERROR';
  label?: string;
}) {
  const dotColor =
    status === 'PASS' ? '#62c073' : status === 'WARN' ? '#999999' : '#ededed';
  return (
    <span className="v-chip font-mono">
      <span
        className="w-[6px] h-[6px] rounded-full inline-block flex-shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <span>{label || status}</span>
    </span>
  );
}

function Reveal({
  children,
  delay = 0,
  className = '',
  direction = 'up',
  repeat = true,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  direction?: 'up' | 'left' | 'right' | 'zoom';
  repeat?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          if (!repeat) observer.disconnect();
        } else if (repeat) {
          setVisible(false);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [repeat]);

  const hiddenTransform =
    direction === 'left'
      ? 'opacity-0 -translate-x-8'
      : direction === 'right'
        ? 'opacity-0 translate-x-8'
        : direction === 'zoom'
          ? 'opacity-0 scale-95 translate-y-4'
          : 'opacity-0 translate-y-8 scale-[0.98]';

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${visible ? delay : 0}ms`,
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`transition-all duration-700 will-change-transform ${
        visible ? 'opacity-100 translate-x-0 translate-y-0 scale-100' : hiddenTransform
      } ${className}`}
    >
      {children}
    </div>
  );
}

function SectionHeader({ index, label }: { index: string; label: string }) {
  return (
    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999] pb-4 border-b border-[rgba(255,255,255,0.12)] mb-10">
      <span className="inline-flex items-center gap-2 text-[#ededed]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#52a8ff]" />
        {index}
      </span>
      <span>{label}</span>
      <span className="text-[#ededed]">AEGIS</span>
    </div>
  );
}

const HERO_MODES = [
  {
    tag: 'MISSION-FIRST',
    ctaLabel: 'Open Command Center',
    ctaHref: '/dashboard',
    rightCaption: 'Secure investigations through advanced digital forensics',
    rightLinkLabel: 'Explore services',
    rightLinkHref: '#solutions',
  },
  {
    tag: 'TELECOM-CORE',
    ctaLabel: 'Launch IPDR Analyzer',
    ctaHref: '/ipdr',
    rightCaption: '500/page streaming with Chart.js patterns & PDF exports',
    rightLinkLabel: 'Upload operator files',
    rightLinkHref: '/ipdr/upload',
  },
  {
    tag: 'ZERO-TRUST',
    ctaLabel: 'Open Evidence Vault',
    ctaHref: '/evidence',
    rightCaption: 'Cryptographically sealed artifacts verifiable in court',
    rightLinkLabel: 'Verify hashes',
    rightLinkHref: '/ipdr/integrity',
  },
];

interface TraceSpan {
  id: string;
  span: string;
  status: 'PASS' | 'WARN' | 'ERROR';
  startPct: number;
  widthPct: number;
  duration: string;
  href: string;
  detail: string;
}

const TRACE_SPANS: TraceSpan[] = [
  { id: 'evt_ipdr_airtel_01', span: 'ipdr.ingest.airtel_jio_vi', status: 'PASS', startPct: 2, widthPct: 16, duration: '240 ms', href: '/ipdr/upload', detail: 'Multi-file CSV/XLSX operator detection, banner/footer skip & SHA-256 dedup' },
  { id: 'evt_voip_whatsapp_02', span: 'voip.classify.whatsapp_meet', status: 'PASS', startPct: 15, widthPct: 14, duration: '34 ms', href: '/ipdr/voip', detail: 'Detects WhatsApp, Telegram, Instagram, Google Meet, Zoom & SIP sessions' },
  { id: 'evt_bparty_match_03', span: 'bparty.bisect_window_120s', status: 'WARN', startPct: 27, widthPct: 20, duration: '1.12 s', href: '/ipdr/b-party', detail: 'Cross-matches target MSISDN against suspected B-parties in the same case' },
  { id: 'evt_tor_relay_04', span: 'forensics.tor_185_220_101', status: 'ERROR', startPct: 45, widthPct: 13, duration: '65 ms', href: '/ipdr/dark-web', detail: 'Checks destination IPs against historical Tor relay lists by session YYYY-MM' },
  { id: 'evt_osint_scan_05', span: 'osint.spiderfoot_engine', status: 'PASS', startPct: 56, widthPct: 16, duration: '410 ms', href: '/osint', detail: 'Embedded OsintFootprints OSINT automation on port 5001 + PDF target report' },
  { id: 'evt_ai_legal_06', span: 'cases.ai_legal_bns_it_act', status: 'PASS', startPct: 70, widthPct: 15, duration: '190 ms', href: '/cases', detail: 'Extracts facts, BNS/IT Act provisions & FIR draft from incident narratives' },
  { id: 'evt_ransomware_07', span: 'malware.sandbox_yara_mitre', status: 'PASS', startPct: 84, widthPct: 14, duration: '320 ms', href: '/ransomware', detail: 'Process tree, MITRE ATT&CK matrix & behavioral timeline inspection' },
];

type ModuleGroup = 'ALL' | 'PLATFORM' | 'IPDR CORE' | 'INTELLIGENCE' | 'INVESTIGATION' | 'FORENSICS';

const ALL_MODULES: { group: Exclude<ModuleGroup, 'ALL'>; title: string; href: string; desc: string; status: 'PASS' | 'WARN' }[] = [
  { group: 'PLATFORM', title: 'Command Center', href: '/dashboard', desc: 'Real-time case telemetry, WebSocket updates & IOC feed', status: 'PASS' },
  { group: 'PLATFORM', title: 'Cases & AI Legal FIR', href: '/cases', desc: 'FIR registration, BNS/IT Act legal intelligence & GeoMap', status: 'PASS' },
  { group: 'PLATFORM', title: 'OSINT Lab', href: '/osint', desc: 'Embedded OsintFootprints automation & target PDF reports', status: 'PASS' },
  { group: 'PLATFORM', title: 'Ransomware Lab', href: '/ransomware', desc: 'Malware behavioral timeline, process tree & MITRE matrix', status: 'WARN' },
  { group: 'PLATFORM', title: 'Evidence Vault', href: '/evidence', desc: 'Digital artifact vault with SHA-256 & MD5 verification', status: 'PASS' },
  { group: 'PLATFORM', title: 'Platform Reports', href: '/reports', desc: 'AI-assisted executive forensic report generator', status: 'PASS' },

  { group: 'IPDR CORE', title: 'IPDR Analyzer', href: '/ipdr', desc: '500/page table, Chart.js pattern graphs, Save to Evidence & PDF', status: 'PASS' },
  { group: 'IPDR CORE', title: 'Upload Data', href: '/ipdr/upload', desc: 'CSV/XLSX & folder upload for Airtel, Jio & Vi with dedup', status: 'PASS' },
  { group: 'IPDR CORE', title: 'Activity Analysis', href: '/ipdr/activity', desc: 'Per-MSISDN 24-hour distribution & top used services', status: 'PASS' },
  { group: 'IPDR CORE', title: 'VOIP Analysis', href: '/ipdr/voip', desc: 'WhatsApp, Telegram, Google Meet, Zoom & SIP call detection', status: 'PASS' },
  { group: 'IPDR CORE', title: 'B-Party Detection', href: '/ipdr/b-party', desc: 'Cross-match target MSISDN with suspected B-parties', status: 'PASS' },
  { group: 'IPDR CORE', title: 'Device Change', href: '/ipdr/device-change', desc: 'IMEI handset & IMSI SIM switch timeline', status: 'PASS' },

  { group: 'INTELLIGENCE', title: 'Intelligence Center', href: '/ipdr/intelligence', desc: 'Threat & behavior overview with top contacted IPs', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'Network Graph', href: '/ipdr/network-graph', desc: 'Interactive Cytoscape link graph (MSISDN ↔ App ↔ IP)', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'Correlation Engine', href: '/ipdr/correlation', desc: 'Side-by-side synchronized contact evidence for two numbers', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'Protocol Analysis', href: '/ipdr/protocols', desc: 'Traffic session & byte breakdown by protocol', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'Port Traffic', href: '/ipdr/ports', desc: 'Destination IP + port aggregation with service mapping', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'Bulk IP Lookup', href: '/ipdr/bulk-lookup', desc: 'Offline GeoIP/ASN resolver (country, city, ISP, org)', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'IP Reverse Sweep', href: '/ipdr/reverse-sweep', desc: 'Offline PTR reverse-DNS & AS number resolution', status: 'PASS' },
  { group: 'INTELLIGENCE', title: 'CDN Analysis', href: '/ipdr/cdn', desc: 'Flags Google, Meta, Cloudflare, Akamai, AWS & Fastly edges', status: 'PASS' },

  { group: 'INVESTIGATION', title: 'Geo Intelligence', href: '/ipdr/geo', desc: 'Interactive map of cell towers & enriched IP destinations', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'IPDR Timeline', href: '/ipdr/timeline', desc: 'Oldest-first 500/page stream with whole-case category counts', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'VPN & Proxy', href: '/ipdr/vpn-proxy', desc: 'Offline detection of VPN, proxy, Tor & datacenter IPs', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'Monitoring Alerts', href: '/ipdr/monitoring', desc: 'Impossible travel (>800 km/h), Tor & VPN engine alerts', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'Case Manager', href: '/ipdr/case-manager', desc: 'Select active case & persist investigation findings', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'CDR + IPDR Combined', href: '/ipdr/combined', desc: 'Unified voice, SMS & internet session chronology', status: 'PASS' },
  { group: 'INVESTIGATION', title: 'Chain of Custody', href: '/ipdr/custody', desc: 'Immutable evidence handover & custodian log', status: 'PASS' },

  { group: 'FORENSICS', title: 'Dark Web Threats', href: '/ipdr/dark-web', desc: 'Month-indexed (YYYY-MM) Tor relay verification', status: 'PASS' },
  { group: 'FORENSICS', title: 'Crypto Detection', href: '/ipdr/crypto', desc: 'Crypto protocol ports & exchange/mining pool networks', status: 'PASS' },
  { group: 'FORENSICS', title: 'Banking Activity', href: '/ipdr/banking', desc: 'Offline matching against banking & UPI payment gateways', status: 'PASS' },
  { group: 'FORENSICS', title: 'Evidence Integrity', href: '/ipdr/integrity', desc: 'MD5, SHA-1, SHA-256 & SHA-512 cryptographic file hashes', status: 'PASS' },
  { group: 'FORENSICS', title: 'IPDR Reports', href: '/ipdr/reports', desc: 'Export full case findings as PDF, CSV, JSON or XLSX', status: 'PASS' },
];

const FAQ_ITEMS = [
  {
    q: 'How does AEGIS process Airtel, Jio, and Vi telecom dumps?',
    a: 'AEGIS automatically detects operator CSV/XLSX layouts for IPDR, CDR, and NAT allocation logs, strips title banners and disclaimers, and deduplicates identical files and rows using SHA-256.',
  },
  {
    q: 'What forensic checks run completely offline?',
    a: 'Bulk IP GeoIP/ASN lookup, PTR Reverse Sweep, CDN identification, VPN/Proxy detection, month-indexed (YYYY-MM) Tor relay matching, Crypto pool detection, and Banking/UPI gateway matching all execute offline.',
  },
  {
    q: 'How is evidence integrity and Chain of Custody guaranteed?',
    a: 'Every ingested artifact is hashed with MD5, SHA-1, SHA-256, and SHA-512, stored in the Evidence Vault, and tracked with custodian handover logs and downloadable forensic PDF reports.',
  },
  {
    q: 'Can AEGIS draft FIRs and map BNS / IT Act sections?',
    a: 'Yes. Inside Cases, the AI Legal Intelligence engine extracts facts from incident narratives, maps relevant BNS and IT Act sections, and generates structured FIR drafts.',
  },
];

const TESTIMONIALS = [
  {
    quote: "AEGIS's IPDR & B-Party engine correlated 120,000 telecom records and flagged the suspect's WhatsApp VOIP window in under two minutes.",
    author: 'Marcus Wright, Lead Cyber Investigator',
  },
  {
    quote: 'Having offline Tor relay verification, GeoIP, and SHA-512 Evidence Vault hashing in one platform eliminated our manual spreadsheet workflow.',
    author: 'Aisha Patel, Digital Forensics Lead',
  },
  {
    quote: 'The AI Legal FIR module mapped BNS 318 and IT Act 66C/66D accurately and exported a court-ready PDF report straight from the case file.',
    author: 'Sarah Chen, Incident Response Director',
  },
  {
    quote: 'Switching between Airtel CDR, Jio IPDR, and Vi NAT logs without worrying about duplicate rows or header formatting saved us days.',
    author: 'R. Deshmukh, Telecom Intelligence Unit',
  },
  {
    quote: 'OsintFootprints integration alongside the Cytoscape Network Graph made mapping C2 IPs and mule banking gateways effortless.',
    author: 'Elena Vance, Threat Intelligence Analyst',
  },
  {
    quote: 'Every evidence artifact stays cryptographically sealed with verifiable MD5/SHA-256 digests and an immutable Chain of Custody trail.',
    author: 'Vikram Rao, Forensic Audit Officer',
  },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [activeSpanId, setActiveSpanId] = useState<string>('evt_tor_relay_04');
  const [autoPlayTrace, setAutoPlayTrace] = useState(false);
  const [moduleFilter, setModuleFilter] = useState<ModuleGroup>('ALL');
  const [moduleQuery, setModuleQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(1);
  const [liveTotals, setLiveTotals] = useState({ records: 120000, cases: 4, msisdns: 800 });
  const [recentCases, setRecentCases] = useState<any[]>([]);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setScrollY(y);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(100, Math.max(0, (y / docHeight) * 100)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('/api/v1/ipdr/cases-overview', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})),
      fetch('/api/v1/dashboard/stats', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/v1/cases', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([ov, stats, casesArr]) => {
        const entries = Object.values(ov || {}) as { total_records?: number; unique_msisdns?: number }[];
        const sumRecs = entries.reduce((a, b) => a + (b.total_records || 0), 0);
        const maxMsisdn = entries.reduce((a, b) => Math.max(a, b.unique_msisdns || 0), 0);
        if (sumRecs > 0 || stats?.active_cases) {
          setLiveTotals({
            records: sumRecs || 120000,
            cases: stats?.active_cases || (Array.isArray(casesArr) ? casesArr.length : 4),
            msisdns: maxMsisdn || 800,
          });
        }
        if (Array.isArray(casesArr)) {
          setRecentCases(casesArr.slice(0, 3));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!autoPlayTrace) return;
    const timer = setInterval(() => {
      setActiveSpanId((prev) => {
        const idx = TRACE_SPANS.findIndex((s) => s.id === prev);
        return TRACE_SPANS[(idx + 1) % TRACE_SPANS.length].id;
      });
    }, 2200);
    return () => clearInterval(timer);
  }, [autoPlayTrace]);

  const activeHero = HERO_MODES[heroIndex];
  const activeSpan = TRACE_SPANS.find((s) => s.id === activeSpanId) || TRACE_SPANS[0];
  const visibleModules = ALL_MODULES.filter((m) => {
    if (moduleFilter !== 'ALL' && m.group !== moduleFilter) return false;
    if (!moduleQuery.trim()) return true;
    const q = moduleQuery.toLowerCase();
    return (
      m.title.toLowerCase().includes(q) ||
      m.desc.toLowerCase().includes(q) ||
      m.href.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#03050a] text-[#ffffff] font-sans selection:bg-[#52a8ff]/30 overflow-x-hidden scroll-smooth">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[rgba(255,255,255,0.1)] bg-[#03050a]/85 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 h-[2px] bg-[#52a8ff] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
        <div className="max-w-[1440px] mx-auto px-6 md:px-12 h-[72px] flex items-center justify-between">
          <div className="hidden md:flex items-center gap-1 p-1 rounded-full border border-white/[0.12] bg-white/[0.03] text-[13px]">
            <a href="#about" className="px-3.5 py-1 rounded-full bg-white text-[#09090b] font-medium">
              Home
            </a>
            <a href="#solutions" className="px-3.5 py-1 rounded-full text-[#a1a1aa] hover:text-white transition-colors">
              Solutions
            </a>
            <a href="#modules" className="px-3.5 py-1 rounded-full text-[#a1a1aa] hover:text-white transition-colors">
              Modules
            </a>
            <a href="#faq" className="px-3.5 py-1 rounded-full text-[#a1a1aa] hover:text-white transition-colors">
              FAQ
            </a>
          </div>

          <Link href="/" className="flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="24" height="24" stroke="#ffffff" strokeWidth="1.5" />
              <path d="M14 6L21 19H7L14 6Z" stroke="#52a8ff" strokeWidth="1.5" />
              <circle cx="14" cy="15" r="2" fill="#62c073" />
            </svg>
            <span className="text-[18px] font-medium tracking-[0.18em] text-white">AEGIS</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex text-[13px] text-[#a1a1aa] hover:text-white transition-colors px-2 py-1"
            >
              Command Center
            </Link>
            <Link
              href="/sign"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/[0.22] hover:border-white text-[13px] text-white transition-colors"
            >
              <span>Sign In</span>
              <DiagonalArrow size={11} />
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 text-white border border-[rgba(255,255,255,0.145)] bg-[#0a0c12]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Mobile Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-[#03050a] flex flex-col justify-between p-8 md:hidden">
          <div className="flex items-center justify-between">
            <span className="text-[18px] font-medium tracking-[0.18em] text-white">AEGIS</span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 text-white border border-[rgba(255,255,255,0.145)]"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <nav className="flex flex-col gap-6 text-[22px] font-medium text-white">
            <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
            <a href="#solutions" onClick={() => setMobileMenuOpen(false)}>Solutions &amp; Stream</a>
            <a href="#modules" onClick={() => setMobileMenuOpen(false)}>All Modules (32)</a>
            <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
            <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>Command Center</Link>
          </nav>
          <Link href="/sign" onClick={() => setMobileMenuOpen(false)} className="btn-square w-full py-4 text-[16px]">
            <span>Sign In / Sign Up</span>
            <DiagonalArrow size={12} />
          </Link>
        </div>
      )}

      {/* SHOREPOINT-Aligned Full-Width Framed Hero */}
      <section className="relative border-b border-[rgba(255,255,255,0.12)] overflow-hidden bg-[#03050a] min-h-[88vh] flex flex-col justify-between">
        <img
          src="/hero-vault.jpg"
          alt="AEGIS Mission Forensics Vault"
          style={{
            transform: `translate3d(0, ${Math.min(scrollY * 0.16, 90)}px, 0) scale(${1 + Math.min(scrollY * 0.00012, 0.06)})`,
          }}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-70 pointer-events-none will-change-transform"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(3,5,10,0.72) 0%, rgba(3,5,10,0.12) 28%, rgba(3,5,10,0.12) 62%, rgba(3,5,10,0.94) 100%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[1600px] mx-auto px-6 md:px-12 py-8 flex-1 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.12]">
            <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#e4e4e7]">
              <span className="w-2 h-2 rounded-full bg-[#62c073] animate-pulse" />
              <span>CYBER RESILIENCE · DIGITAL FORENSICS</span>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-1.5 rounded-full border border-white/[0.18] bg-black/50 backdrop-blur-md">
              <div className="flex -space-x-2">
                {['MW', 'AP', 'SC'].map((ini) => (
                  <span
                    key={ini}
                    className="w-6 h-6 rounded-full bg-[#111827] border border-[#52a8ff]/60 flex items-center justify-center font-mono text-[9px] text-white"
                  >
                    {ini}
                  </span>
                ))}
              </div>
              <span className="font-mono text-[11px] text-[#e4e4e7]">
                32 Live Modules · {liveTotals.cases} Active Cases
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[340px] md:min-h-[420px] flex items-center justify-center">
            <a
              href="#solutions"
              aria-label="Explore AEGIS Solutions"
              className="w-24 h-24 rounded-full opacity-0 hover:opacity-10 transition-opacity bg-white"
            />
          </div>

          <div className="pt-6 border-t border-white/[0.14] grid grid-cols-1 lg:grid-cols-12 items-end gap-6">
            <div className="lg:col-span-4 space-y-2">
              <div className="flex items-center gap-3">
                <span className="inline-flex px-3 py-1 rounded-full border border-white/[0.25] bg-black/45 backdrop-blur-sm font-mono text-[10px] uppercase tracking-[0.14em] text-white">
                  {activeHero.tag}
                </span>
                <div className="flex items-center gap-1.5">
                  {HERO_MODES.map((m, i) => (
                    <button
                      key={m.tag}
                      type="button"
                      onClick={() => setHeroIndex(i)}
                      aria-label={`Switch hero mode ${i + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        heroIndex === i ? 'w-5 bg-[#52a8ff]' : 'w-1.5 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-[32px] font-medium tracking-[-1.5px] text-[#52a8ff] font-mono">
                  {Math.round(liveTotals.records / 1000)}K+
                </span>
                <span className="text-[12px] font-mono text-[#d4d4d8]">
                  Indexed IPDR / CDR records · {liveTotals.msisdns} MSISDNs
                </span>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-wrap items-center lg:justify-center gap-3">
              <Link href={activeHero.ctaHref} className="btn-square px-5 py-3 text-[14px]">
                <span>{activeHero.ctaLabel}</span>
                <DiagonalArrow size={12} />
              </Link>
              <Link
                href="/ipdr/upload"
                className="px-5 py-3 text-[13px] font-mono text-white border border-white/[0.22] bg-black/60 hover:border-[#52a8ff] transition-colors"
              >
                UPLOAD IPDR / CDR →
              </Link>
            </div>

            <div className="lg:col-span-4 lg:text-right space-y-1">
              <p className="text-[13px] text-[#d4d4d8] leading-snug">{activeHero.rightCaption}</p>
              <Link
                href={activeHero.rightLinkHref}
                className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#52a8ff] hover:underline"
              >
                {activeHero.rightLinkLabel} <DiagonalArrow size={11} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Column KPI & Operator Strip */}
      <section className="border-b border-[rgba(255,255,255,0.12)] bg-[#05070d]">
        <Reveal className="max-w-[1440px] mx-auto px-6 md:px-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[rgba(255,255,255,0.1)]">
            {[
              { value: 'SHA-512', label: 'Tamper-Evident Security Standard' },
              { value: `${Math.round(liveTotals.records / 1000)}K+`, label: 'Telecom Sessions Indexed' },
              { value: '32', label: 'Live Forensic Workspaces' },
              { value: '99.9%', label: 'Offline Threat Match Precision' },
            ].map((kpi, idx) => (
              <Reveal key={kpi.label} delay={idx * 80} className="py-7 px-4 md:px-8">
                <div className="text-[28px] md:text-[34px] font-medium tracking-[-1.2px] text-white font-mono">
                  {kpi.value}
                </div>
                <div className="font-mono text-[11px] text-[#999999] mt-1">{kpi.label}</div>
              </Reveal>
            ))}
          </div>

          <div
            style={{ transform: `translate3d(${((scrollY * 0.04) % 40) - 20}px, 0, 0)` }}
            className="py-4 border-t border-[rgba(255,255,255,0.08)] flex flex-wrap items-center justify-center gap-6 md:gap-12 font-mono text-[11px] tracking-[0.18em] text-[#71717a] will-change-transform transition-transform duration-150"
          >
            {['AIRTEL', 'JIO', 'VI', 'OSINTFOOTPRINTS', 'MITRE ATT&CK', 'BNS / IT ACT'].map((brand) => (
              <span key={brand} className="hover:text-[#d4d4d8] transition-colors">
                {brand}
              </span>
            ))}
          </div>
        </Reveal>
      </section>

      {/* • 01 / ABOUT AEGIS */}
      <section id="about" className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 border-b border-[rgba(255,255,255,0.12)]">
        <Reveal>
          <SectionHeader index="• 01" label="ABOUT US" />
        </Reveal>

        <Reveal delay={80} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-8 space-y-8">
            <h2 className="text-[28px] md:text-[38px] font-medium tracking-[-1.2px] leading-[1.15] text-white max-w-3xl">
              AEGIS was founded to bridge the gap between raw telecom logs and the ever-changing cyber threat landscape.
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-[14px] text-[#a1a1aa] leading-relaxed">
              <p>
                In an era where cyber threats evolve by the hour, investigators need more than manual spreadsheets—they need automated IPDR correlation, VOIP call attribution, and dark-web intelligence.
              </p>
              <p>
                AEGIS ingests Airtel, Jio, and Vi records offline, verifies every artifact with MD5/SHA-256/SHA-512 hashes, and produces court-admissible PDF, CSV, JSON, and XLSX reports.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                { title: 'IPDR Analyzer', sub: '500/page + Graphs', href: '/ipdr' },
                { title: 'OSINT Lab', sub: 'SpiderFoot :5001', href: '/osint' },
                { title: 'Ransomware Lab', sub: 'YARA & MITRE', href: '/ransomware' },
                { title: 'Evidence Vault', sub: 'SHA-256 Custody', href: '/evidence' },
              ].map((tile, idx) => (
                <Reveal key={tile.href} delay={idx * 70}>
                  <Link
                    href={tile.href}
                    className="block h-full rounded-lg bg-gradient-to-b from-[#0f1629] to-[#080a10] border border-[rgba(255,255,255,0.12)] hover:border-[#52a8ff] hover:-translate-y-1 p-3.5 transition-all group"
                  >
                    <div className="font-mono text-[11px] text-[#52a8ff] flex items-center justify-between">
                      <span>LIVE</span>
                      <DiagonalArrow size={10} />
                    </div>
                    <div className="text-[13px] font-medium text-white mt-2 group-hover:text-[#52a8ff] transition-colors">
                      {tile.title}
                    </div>
                    <div className="font-mono text-[10px] text-[#71717a] mt-0.5">{tile.sub}</div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col items-center lg:items-end gap-6">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                <circle cx="90" cy="90" r="76" stroke="rgba(255,255,255,0.1)" strokeWidth="8" fill="none" />
                <circle
                  cx="90"
                  cy="90"
                  r="76"
                  stroke="#52a8ff"
                  strokeWidth="8"
                  strokeDasharray="477"
                  strokeDashoffset="24"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                <span className="text-[36px] font-medium tracking-[-1.5px] text-white font-mono">100%</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#999999] mt-1">
                  of artifacts get SHA-512 verified
                </span>
              </div>
            </div>

            {recentCases.length > 0 && (
              <div className="w-full max-w-xs rounded-lg border border-[rgba(255,255,255,0.12)] bg-[#0a0c12] p-3.5 space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">
                  ACTIVE CASE QUEUE
                </div>
                {recentCases.map((c) => (
                  <Link
                    key={c.id}
                    href={`/cases/${c.id}`}
                    className="flex items-center justify-between text-[12px] py-1 border-t border-white/[0.06] hover:text-[#52a8ff] transition-colors"
                  >
                    <span className="font-mono text-[#52a8ff]">{c.case_number}</span>
                    <span className="text-[#d4d4d8] truncate max-w-[140px]">{c.title}</span>
                    <ArrowUpRight className="w-3 h-3 text-[#71717a] flex-shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Reveal>
      </section>

      {/* • 02 / SOLUTIONS & EVENT STREAM */}
      <section id="solutions" className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 border-b border-[rgba(255,255,255,0.12)] space-y-16">
        <Reveal>
          <SectionHeader index="• 02" label="SOLUTIONS & EVENT STREAM" />

          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-[32px] md:text-[42px] font-medium tracking-[-1.2px] text-white leading-tight">
              Anytime protection &amp; forensic intelligence
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Link
              href="/ipdr"
              className="md:col-span-2 rounded-xl bg-gradient-to-br from-[#0e1422] via-[#0a0c12] to-[#05070c] border border-[rgba(255,255,255,0.12)] hover:border-[#52a8ff] p-7 md:p-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-colors group"
            >
              <div className="space-y-3 max-w-xl">
                <StatusChip status="PASS" label="IPDR CORE · TELECOM" />
                <h3 className="text-[22px] font-medium text-white group-hover:text-[#52a8ff] transition-colors">
                  IPDR &amp; CDR Telecom Forensics
                </h3>
                <p className="text-[14px] text-[#a1a1aa] leading-relaxed">
                  Auto-detect Airtel, Jio, and Vi CSV/XLSX layouts, classify WhatsApp/Telegram/Meet VOIP calls, cross-match B-Parties, and track IMEI handset and IMSI SIM switches.
                </p>
              </div>
              <div className="flex items-center gap-5 w-full md:w-auto justify-between">
                <svg width="96" height="96" viewBox="0 0 88 88" fill="none" className="hidden sm:block flex-shrink-0">
                  <path d="M44 8L74 20V44C74 62 61 75 44 80C27 75 14 62 14 44V20L44 8Z" stroke="#52a8ff" strokeWidth="1.6" fill="rgba(82,168,255,0.12)" />
                  <circle cx="44" cy="43" r="14" stroke="#62c073" strokeWidth="1.5" />
                  <circle cx="44" cy="43" r="4" fill="#52a8ff" />
                </svg>
                <div className="rounded-lg bg-[#03050a] border border-[rgba(255,255,255,0.12)] p-4 font-mono text-[11px] text-[#d4d4d8] space-y-1.5 w-full md:w-64 flex-shrink-0">
                  <div className="flex justify-between"><span className="text-[#71717a]">OPERATORS</span><span className="text-[#62c073]">AIRTEL · JIO · VI</span></div>
                  <div className="flex justify-between"><span className="text-[#71717a]">DEDUP</span><span>SHA-256 + ROW HASH</span></div>
                  <div className="flex justify-between"><span className="text-[#71717a]">EXPORTS</span><span className="text-[#52a8ff]">PDF · CSV · XLSX</span></div>
                </div>
              </div>
            </Link>

            <Link
              href="/osint"
              className="rounded-xl bg-gradient-to-b from-[#0d121d] to-[#07090f] border border-[rgba(255,255,255,0.12)] hover:border-[#52a8ff] p-7 flex flex-col justify-between gap-6 transition-colors group"
            >
              <div className="space-y-2.5">
                <StatusChip status="PASS" label="INTELLIGENCE · DARK WEB" />
                <h3 className="text-[20px] font-medium text-white group-hover:text-[#52a8ff] transition-colors">
                  OSINT &amp; Threat Intelligence
                </h3>
                <p className="text-[14px] text-[#a1a1aa] leading-relaxed">
                  Run automated OsintFootprints target scans, match historical Tor relays by YYYY-MM, and flag VPN, CDN, Crypto, and Banking traffic offline.
                </p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-mono text-[12px] text-[#52a8ff] inline-flex items-center gap-1.5">
                  Launch OSINT Lab <DiagonalArrow size={11} />
                </span>
                <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                  <circle cx="32" cy="32" r="24" stroke="rgba(255,255,255,0.15)" strokeWidth="1.2" />
                  <circle cx="32" cy="32" r="14" stroke="#52a8ff" strokeWidth="1.5" />
                  <circle cx="42" cy="22" r="3" fill="#62c073" />
                </svg>
              </div>
            </Link>

            <Link
              href="/evidence"
              className="rounded-xl bg-gradient-to-b from-[#0d121d] to-[#07090f] border border-[rgba(255,255,255,0.12)] hover:border-[#52a8ff] p-7 flex flex-col justify-between gap-6 transition-colors group"
            >
              <div className="space-y-2.5">
                <StatusChip status="PASS" label="CUSTODY · AI LEGAL FIR" />
                <h3 className="text-[20px] font-medium text-white group-hover:text-[#52a8ff] transition-colors">
                  Evidence Vault &amp; AI Legal FIR
                </h3>
                <p className="text-[14px] text-[#a1a1aa] leading-relaxed">
                  Ingest real forensic artifacts with server-side SHA-256 verification, bind them to active FIR cases, and draft BNS / IT Act legal briefs.
                </p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-mono text-[12px] text-[#52a8ff] inline-flex items-center gap-1.5">
                  Open Evidence Vault <DiagonalArrow size={11} />
                </span>
                <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                  <path d="M32 10L52 18V34C52 46 43 55 32 58C21 55 12 46 12 34V18L32 10Z" stroke="#52a8ff" strokeWidth="1.5" fill="rgba(82,168,255,0.1)" />
                  <path d="M24 33L30 39L41 27" stroke="#62c073" strokeWidth="2" />
                </svg>
              </div>
            </Link>
          </div>
        </Reveal>

        {/* Interactive 7-Span Forensic Event Stream */}
        <Reveal delay={100} className="space-y-5">
          <div id="event-stream" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999] mb-1">
                  LIVE PLATFORM PIPELINE TRACE
                </p>
                <h3 className="text-[24px] font-medium tracking-[-0.8px] text-white">
                  Forensic Event Stream
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAutoPlayTrace((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[rgba(255,255,255,0.145)] bg-[#0a0c12] hover:border-[#52a8ff] font-mono text-[11px] text-[#ededed] transition-colors"
                >
                  {autoPlayTrace ? <Pause className="w-3 h-3 text-[#52a8ff]" /> : <Play className="w-3 h-3 text-[#62c073]" />}
                  <span>{autoPlayTrace ? 'PAUSE TRACE' : 'PLAY TRACE'}</span>
                </button>
                <span className="font-mono text-[12px] text-[#999999] hidden sm:inline">
                  Click any span to inspect &amp; launch
                </span>
              </div>
            </div>

            <div className="dark-tech-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[rgba(255,255,255,0.145)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[12px] text-[#ededed]">
                    TRACE_ID: aegis-pipeline / {liveTotals.cases} ACTIVE CASES
                  </span>
                  <StatusChip status="PASS" label={`${liveTotals.records.toLocaleString()} RECORDS`} />
                </div>
                <div className="flex items-center gap-2">
                  <StatusChip status="PASS" label={`${liveTotals.msisdns} MSISDNs`} />
                  <StatusChip status="WARN" label="WINDOW: 1.5H" />
                </div>
              </div>

              <div className="flex flex-col md:flex-row">
                <div className="w-full md:w-[240px] flex-shrink-0 border-b md:border-b-0 md:border-r border-[rgba(255,255,255,0.145)] max-h-[340px] overflow-y-auto">
                  {TRACE_SPANS.map((s) => {
                    const isActive = s.id === activeSpanId;
                    const dotColor =
                      s.status === 'PASS' ? '#62c073' : s.status === 'WARN' ? '#999999' : '#ededed';
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveSpanId(s.id)}
                        className={`w-full text-left px-4 py-3 border-b border-[rgba(255,255,255,0.08)] flex items-center gap-2.5 font-mono text-[12px] transition-colors ${
                          isActive ? 'bg-[#1f1f1f] text-white' : 'text-[#999999] hover:bg-[#111111]'
                        }`}
                      >
                        <span
                          className="w-[6px] h-[6px] rounded-full flex-shrink-0"
                          style={{ backgroundColor: isActive ? '#52a8ff' : dotColor }}
                        />
                        <span className="truncate">{s.id}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex-1 overflow-x-auto">
                  <table className="w-full text-left font-mono text-[12px]">
                    <thead className="border-b border-[rgba(255,255,255,0.145)] text-[#999999]">
                      <tr>
                        <th className="py-3 px-4 font-normal">SPAN</th>
                        <th className="py-3 px-4 font-normal w-[45%]">START (1.5H RELATIVE)</th>
                        <th className="py-3 px-4 font-normal text-right">DURATION</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(255,255,255,0.08)]">
                      {TRACE_SPANS.map((s) => {
                        const isActive = s.id === activeSpanId;
                        return (
                          <tr
                            key={s.id}
                            onClick={() => setActiveSpanId(s.id)}
                            className={`cursor-pointer transition-colors ${
                              isActive ? 'bg-[#141414]' : 'hover:bg-[#0f0f0f]'
                            }`}
                          >
                            <td className="py-3 px-4 text-[#ededed] whitespace-nowrap">
                              <span className={isActive ? 'text-[#52a8ff]' : ''}>{s.span}</span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="w-full h-1.5 bg-transparent relative">
                                <div
                                  className="absolute top-0 h-full rounded-[2px] transition-all"
                                  style={{
                                    left: `${s.startPct}%`,
                                    width: `${s.widthPct}%`,
                                    backgroundColor: isActive ? '#52a8ff' : 'rgba(255, 255, 255, 0.18)',
                                  }}
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right text-[#999999] whitespace-nowrap">
                              {s.duration}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[rgba(255,255,255,0.145)] bg-[#050505] flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-[12px]">
                <div className="flex items-center gap-3">
                  <span className="text-[#52a8ff]">{activeSpan.span}</span>
                  <span className="text-[#999999]">{activeSpan.detail}</span>
                </div>
                <Link href={activeSpan.href} className="btn-square px-3 py-1.5 text-[12px] flex-shrink-0">
                  <span>Open Module</span>
                  <DiagonalArrow size={12} />
                </Link>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Complete 32-Module Feature Directory inside Section 02 */}
        <Reveal delay={120} className="space-y-6 pt-4">
          <div id="modules" className="space-y-6">
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#999999] mb-1">
                  COMPLETE FEATURE DIRECTORY ({visibleModules.length} / 32 MODULES)
                </p>
                <h3 className="text-[24px] font-medium tracking-[-0.8px] text-white">
                  Every Live Workspace &amp; Forensic Tool
                </h3>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#71717a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={moduleQuery}
                    onChange={(e) => setModuleQuery(e.target.value)}
                    placeholder="Search 32 tools (e.g. tor, voip)..."
                    className="bg-[#0a0c12] border border-[rgba(255,255,255,0.145)] pl-8 pr-3 py-1.5 font-mono text-[11px] text-white placeholder:text-[#71717a] focus:outline-none focus:border-[#52a8ff] w-full sm:w-56"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'PLATFORM', 'IPDR CORE', 'INTELLIGENCE', 'INVESTIGATION', 'FORENSICS'] as ModuleGroup[]).map(
                    (grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setModuleFilter(grp)}
                        className={`px-3 py-1.5 font-mono text-[11px] border transition-colors ${
                          moduleFilter === grp
                            ? 'bg-[#ffffff] text-[#121212] border-[#ffffff]'
                            : 'bg-[#0a0c12] text-[#999999] border-[rgba(255,255,255,0.145)] hover:text-white'
                        }`}
                      >
                        {grp}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleModules.map((mod) => (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="rounded-lg bg-[#0a0c12] border border-[rgba(255,255,255,0.12)] p-5 flex flex-col justify-between gap-4 hover:border-[#52a8ff] transition-colors group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#999999]">{mod.group}</span>
                      <StatusChip status={mod.status} label={mod.status === 'PASS' ? 'LIVE' : 'DEMO'} />
                    </div>
                    <h4 className="text-[15px] font-medium text-white group-hover:text-[#52a8ff] transition-colors">
                      {mod.title}
                    </h4>
                    <p className="text-[13px] text-[#999999] leading-relaxed">{mod.desc}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[rgba(255,255,255,0.08)] font-mono text-[11px] text-[#ededed]">
                    <span>{mod.href}</span>
                    <DiagonalArrow size={11} />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* • 03 / WHY CHOOSE US */}
      <section className="relative border-b border-[rgba(255,255,255,0.12)] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-80 opacity-55"
          style={{
            background: 'radial-gradient(ellipse at 50% 105%, rgba(82,168,255,0.55) 0%, rgba(3,5,10,0) 68%)',
          }}
        />
        <Reveal className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 relative z-10">
          <SectionHeader index="• 03" label="WHY CHOOSE US" />

          <h2 className="text-[32px] md:text-[40px] font-medium tracking-[-1.2px] text-white text-center mb-12 leading-tight">
            Anytime protection &amp; evidentiary precision
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: ShieldCheck,
                title: 'Zero-Tamper Integrity',
                desc: 'Server-side MD5, SHA-1, SHA-256 & SHA-512 hashing with 1-byte tamper guard.',
              },
              {
                icon: Cpu,
                title: 'No Room for Leakage',
                desc: '100% offline GeoIP, ASN, PTR, CDN, Tor & Banking lookups on local databases.',
              },
              {
                icon: GitBranch,
                title: 'Adaptive Correlation',
                desc: 'Synchronized B-Party & dual-MSISDN contact evidence across VOIP and CDR logs.',
              },
              {
                icon: FileCheck2,
                title: 'Without Complexity',
                desc: 'Court-ready PDF, CSV, JSON, and XLSX reports with full Chain of Custody logs.',
              },
            ].map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={idx * 90}>
                  <div className="rounded-xl bg-gradient-to-b from-white/[0.12] via-white/[0.04] to-white/[0.02] backdrop-blur-md border border-[rgba(255,255,255,0.18)] hover:border-[#52a8ff]/70 hover:-translate-y-1.5 transition-all p-6 flex flex-col justify-between min-h-[250px]">
                    <div className="w-9 h-9 rounded-full border border-white/[0.2] bg-black/40 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <div className="mt-10 space-y-2">
                      <h3 className="text-[19px] font-medium text-white leading-snug">{pillar.title}</h3>
                      <p className="text-[13px] text-[#d4d4d8] leading-relaxed">{pillar.desc}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </Reveal>
      </section>

      {/* • 04 / FAQ */}
      <section id="faq" className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 border-b border-[rgba(255,255,255,0.12)]">
        <Reveal>
          <SectionHeader index="• 04" label="FAQ" />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="text-[32px] font-medium tracking-[-1.2px] text-white leading-tight">
                Questions &amp; Answers
              </h2>
              <p className="text-[14px] text-[#999999] leading-relaxed">
                Operational details on telecom ingestion, offline threat enrichment, and chain-of-custody verification.
              </p>
              <Link href="/dashboard" className="inline-flex items-center gap-1.5 font-mono text-[12px] text-[#52a8ff] hover:underline pt-2">
                Open Command Center <DiagonalArrow size={11} />
              </Link>
            </div>

            <div className="lg:col-span-8 divide-y divide-[rgba(255,255,255,0.1)] border-t border-b border-[rgba(255,255,255,0.1)]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="bg-[#07090f]">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.02] transition-colors"
                    >
                      <span className="text-[15px] font-medium text-white">{item.q}</span>
                      {isOpen ? (
                        <X className="w-4 h-4 text-[#52a8ff] flex-shrink-0" />
                      ) : (
                        <Plus className="w-4 h-4 text-[#999999] flex-shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-[14px] text-[#a1a1aa] leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </Reveal>
      </section>

      {/* • 05 / TESTIMONIAL */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-12 py-20 border-b border-[rgba(255,255,255,0.12)]">
        <Reveal>
          <SectionHeader index="• 05" label="TESTIMONIAL" />

          <h2 className="text-[32px] md:text-[38px] font-medium tracking-[-1.2px] text-white text-center mb-12">
            Hear what others say
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {TESTIMONIALS.map((t, idx) => (
              <Reveal key={t.author} delay={idx * 70}>
                <div className="h-full rounded-xl bg-[#0a0c12] border border-[rgba(255,255,255,0.12)] hover:border-[#52a8ff]/50 hover:-translate-y-1 transition-all p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-1 text-[#f59e0b]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#f59e0b]" />
                      ))}
                    </div>
                    <p className="text-[13px] text-[#d4d4d8] leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  </div>
                  <div className="font-mono text-[11px] text-[#71717a]">{t.author}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Diagonal-Light-Beam CTA Banner */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-12 py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-[rgba(255,255,255,0.14)] bg-[#0a0c12] px-8 py-14 md:py-20 text-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-45"
              style={{
                background:
                  'linear-gradient(125deg, rgba(255,255,255,0.14) 0%, rgba(82,168,255,0.18) 35%, rgba(10,12,18,0) 70%)',
              }}
            />
            <div className="relative z-10 max-w-xl mx-auto space-y-5">
              <h2 className="text-[28px] md:text-[38px] font-medium tracking-[-1.2px] text-white leading-tight">
                Cyber threats won&apos;t wait.
                <br />
                Neither should you.
              </h2>
              <p className="text-[14px] text-[#a1a1aa]">
                Sign in or launch the AEGIS Command Center to investigate telecom, dark-web, and malware evidence.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/dashboard"
                  className="px-6 py-2.5 rounded-full bg-white text-[#09090b] hover:bg-[#e4e4e7] text-[13px] font-medium transition-colors"
                >
                  Launch Command Center
                </Link>
                <Link
                  href="/sign"
                  className="px-6 py-2.5 rounded-full border border-white/[0.2] text-white hover:border-[#52a8ff] text-[13px] font-mono transition-colors"
                >
                  Sign In
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-[rgba(255,255,255,0.12)] bg-[#03050a]">
        <div className="max-w-[1440px] mx-auto px-6 md:px-12 py-12">
          <div className="text-center pb-10 border-b border-white/[0.08]">
            <div className="text-[24px] font-medium tracking-[0.22em] text-white">AEGIS</div>
            <p className="font-mono text-[11px] text-[#71717a] mt-1">
              All-in-one digital forensics &amp; telecom intelligence platform.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-[13px] pt-10">
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Platform</div>
              <div className="flex flex-col gap-1.5 text-[#a1a1aa]">
                <Link href="/dashboard" className="hover:text-white">Command Center</Link>
                <Link href="/cases" className="hover:text-white">Cases &amp; FIR</Link>
                <Link href="/evidence" className="hover:text-white">Evidence Vault</Link>
                <Link href="/osint" className="hover:text-white">OSINT Lab</Link>
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">IPDR Core</div>
              <div className="flex flex-col gap-1.5 text-[#a1a1aa]">
                <Link href="/ipdr" className="hover:text-white">IPDR Analyzer</Link>
                <Link href="/ipdr/upload" className="hover:text-white">Upload Data</Link>
                <Link href="/ipdr/voip" className="hover:text-white">VOIP Analysis</Link>
                <Link href="/ipdr/b-party" className="hover:text-white">B-Party Detection</Link>
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Forensics</div>
              <div className="flex flex-col gap-1.5 text-[#a1a1aa]">
                <Link href="/ipdr/dark-web" className="hover:text-white">Dark Web Threats</Link>
                <Link href="/ipdr/integrity" className="hover:text-white">Evidence Integrity</Link>
                <Link href="/ipdr/reports" className="hover:text-white">IPDR Reports</Link>
                <Link href="/ransomware" className="hover:text-white">Ransomware Lab</Link>
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a]">Account</div>
              <div className="flex flex-col gap-1.5 text-[#a1a1aa]">
                <Link href="/sign" className="hover:text-white">Sign In / Sign Up</Link>
                <a href="#faq" className="hover:text-white">FAQ</a>
                <a href="#modules" className="hover:text-white">All 32 Modules</a>
                <a href="#event-stream" className="hover:text-white">Event Stream</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
