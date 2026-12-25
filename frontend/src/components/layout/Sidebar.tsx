'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, FolderOpen, Search, Globe, BarChart3, ShieldAlert,
  Database, Clock, FileText, Settings, ChevronLeft, ChevronRight, ChevronDown,
  Shield, Fingerprint, LogOut, User, FileDigit, X, Mail, Hash, UploadCloud
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { currentUser } from '@/data/mock-data';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Cases', href: '/cases', icon: FolderOpen },
  { name: 'OSINT Lab', href: '/osint', icon: Globe },
  {
    name: 'IPDR Analyzer',
    href: '/ipdr',
    icon: BarChart3,
    children: [
      { group: 'Core', name: 'IPDR Dashboard', href: '/ipdr' },
      { group: 'Core', name: 'Upload Data', href: '/ipdr/upload' },
      { group: 'Core', name: 'Activity Analysis', href: '/ipdr/activity' },
      { group: 'Core', name: 'VOIP Analysis', href: '/ipdr/voip' },
      { group: 'Core', name: 'B-Party Detection', href: '/ipdr/b-party' },
      { group: 'Core', name: 'Device Change', href: '/ipdr/device-change' },
      { group: 'Intelligence', name: 'Intelligence Center', href: '/ipdr/intelligence' },
      { group: 'Intelligence', name: 'Network Graph', href: '/ipdr/network-graph' },
      { group: 'Intelligence', name: 'Correlation Engine', href: '/ipdr/correlation' },
      { group: 'Intelligence', name: 'Protocol Analysis', href: '/ipdr/protocols' },
      { group: 'Intelligence', name: 'Port Traffic', href: '/ipdr/ports' },
      { group: 'Intelligence', name: 'Bulk IP Lookup', href: '/ipdr/bulk-lookup' },
      { group: 'Intelligence', name: 'IP Reverse Sweep', href: '/ipdr/reverse-sweep' },
      { group: 'Intelligence', name: 'CDN Analysis', href: '/ipdr/cdn' },
      { group: 'Investigation', name: 'Geo Intelligence', href: '/ipdr/geo' },
      { group: 'Investigation', name: 'Timeline', href: '/ipdr/timeline' },
      { group: 'Investigation', name: 'VPN & Proxy', href: '/ipdr/vpn-proxy' },
      { group: 'Investigation', name: 'Monitoring', href: '/ipdr/monitoring' },
      { group: 'Investigation', name: 'Case Manager', href: '/ipdr/case-manager' },
      { group: 'Investigation', name: 'CDR+IPDR Combined', href: '/ipdr/combined' },
      { group: 'Investigation', name: 'Chain of Custody', href: '/ipdr/custody' },
      { group: 'Forensics', name: 'Dark Web Threats', href: '/ipdr/dark-web' },
      { group: 'Forensics', name: 'Crypto Detection', href: '/ipdr/crypto' },
      { group: 'Forensics', name: 'Banking Activity', href: '/ipdr/banking' },
      { group: 'Forensics', name: 'Evidence Integrity', href: '/ipdr/integrity' },
      { group: 'Forensics', name: 'IPDR Reports', href: '/ipdr/reports' },
    ],
  },
  { name: 'Ransomware Lab', href: '/ransomware', icon: ShieldAlert },
  { name: 'Ransomware Lab History', href: '/analysis-history', icon: FileDigit },
  { name: 'Evidence Vault', href: '/evidence', icon: Database },
  { name: 'Timeline', href: '/timeline', icon: Clock },
  { name: 'Reports', href: '/reports', icon: FileText },
  { name: 'Admin', href: '/admin', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showProfileModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowProfileModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showProfileModal]);

  return (
    <aside
      className={cn(
        'h-screen bg-[#0c0e13] border-r border-[#1f232d] z-40',
        'flex flex-col transition-all duration-200 ease-out flex-shrink-0 relative',
        collapsed ? 'w-[64px]' : 'w-[252px]'
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-14 border-b border-[#1f232d]">
        <div className="flex-shrink-0 w-8 h-8 rounded-md flex items-center justify-center overflow-hidden border border-[#2d3342]">
          <Image src="/logo.jpg" alt="Aegis Logo" width={32} height={32} className="object-cover w-full h-full" />
        </div>
        {!collapsed && (
          <div>
            <h1 className="text-sm font-semibold text-[#ededef] tracking-tight leading-none">AEGIS</h1>
            <p className="text-[10px] font-mono text-[#6b7280] tracking-wider uppercase mt-0.5">Forensics Suite</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navigation.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
          const Icon = item.icon;
          const children = (item as any).children as { group?: string; name: string; href: string }[] | undefined;

          return (
            <div key={item.name}>
              <Link
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2 rounded-md text-[13px] font-medium',
                  'transition-colors duration-150 group relative',
                  isActive
                    ? 'bg-[#161922] text-[#ededef] border border-[#2d3342]'
                    : 'text-[#9ca3af] hover:text-[#ededef] hover:bg-[#13161d]'
                )}
              >
                <Icon className={cn(
                  'w-5 h-5 flex-shrink-0 transition-colors',
                  isActive ? 'text-cyber-accent' : 'text-cyber-muted group-hover:text-cyber-text'
                )} />
                {!collapsed && (
                  <span className="animate-fade-in flex-1">{item.name}</span>
                )}
                {!collapsed && children && (
                  <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isActive && 'rotate-180')} />
                )}
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-cyber-accent rounded-r-full" />
                )}
                {collapsed && (
                  <div className="absolute left-full ml-2 px-2 py-1 bg-cyber-card border border-cyber-border rounded-md text-xs text-cyber-text whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                    {item.name}
                  </div>
                )}
              </Link>
              {!collapsed && children && isActive && (
                <div className="mt-1 ml-6 space-y-0.5 border-l border-[#1f232d] pl-2.5">
                  {children.map((sub, idx) => {
                    const subActive = pathname === sub.href;
                    const showGroup = sub.group && (idx === 0 || children[idx - 1]?.group !== sub.group);
                    return (
                      <React.Fragment key={sub.href}>
                        {showGroup && (
                          <div className="px-2 pt-2 pb-1 text-[10px] font-mono uppercase tracking-wider text-[#6b7280]">
                            {sub.group}
                          </div>
                        )}
                        <Link
                          href={sub.href}
                          className={cn(
                            'block px-2 py-1.5 rounded text-xs font-medium transition-colors',
                            subActive
                              ? 'text-[#3b82f6] bg-[#3b82f6]/10'
                              : 'text-[#9ca3af] hover:text-[#ededef] hover:bg-[#13161d]'
                          )}
                        >
                          {sub.name}
                        </Link>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-cyber-border p-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setShowProfileModal(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setShowProfileModal(true);
            }
          }}
          aria-label="Open user profile"
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-md',
            'hover:bg-[#13161d] transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#3b82f6]'
          )}
        >
          <div className="w-7 h-7 bg-[#161922] border border-[#2d3342] rounded-md flex items-center justify-center flex-shrink-0">
            <User className="w-3.5 h-3.5 text-[#9ca3af]" />
          </div>
          {!collapsed && (
            <div className="animate-fade-in flex-1 min-w-0">
              <p className="text-sm font-medium text-cyber-text truncate">{currentUser.full_name}</p>
              <p className="text-xs text-cyber-muted capitalize">{currentUser.role}</p>
            </div>
          )}
          {!collapsed && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                // Clear any stored authentication state here if we had any
                window.location.href = '/sign';
              }}
              className="p-1.5 rounded-md hover:bg-cyber-danger/10 transition-colors group/logout"
              title="Log Out"
            >
              <LogOut className="w-4 h-4 text-cyber-muted group-hover/logout:text-cyber-danger transition-colors flex-shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Collapse button */}
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        className="absolute -right-3 top-20 w-6 h-6 bg-[#13161d] border border-[#1f232d] rounded-full flex items-center justify-center hover:bg-[#181c25] transition-colors z-50"
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3 text-cyber-muted" />
        ) : (
          <ChevronLeft className="w-3 h-3 text-cyber-muted" />
        )}
      </button>

      {/* Profile Modal */}
      {showProfileModal && mounted && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sidebar-profile-title"
          onClick={() => setShowProfileModal(false)}
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70"
          style={{ position: 'fixed' }}
        >
          <div className="bg-[#0f1116] border border-[#1f232d] rounded-md w-full max-w-md shadow-2xl overflow-hidden relative" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex justify-between items-start mb-6">
                <h2 id="sidebar-profile-title" className="text-base font-semibold text-white flex items-center gap-2">
                  <User className="w-4 h-4 text-[#3b82f6]" />
                  User Profile
                </h2>
                <button
                  type="button"
                  aria-label="Close profile modal"
                  onClick={(e) => { e.stopPropagation(); setShowProfileModal(false); }}
                  className="text-cyber-muted hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg shadow-purple-500/20">
                  <User className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">{currentUser.full_name}</h3>
                  <p className="text-sm text-cyber-muted capitalize">{currentUser.role} · {currentUser.department}</p>
                  <span className="inline-block mt-2 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-xs rounded border border-emerald-500/20">
                    Active Session
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-cyber-card p-3 rounded-lg border border-cyber-border">
                  <div className="flex items-center gap-3 text-sm text-cyber-muted mb-1">
                    <Mail className="w-4 h-4" />
                    <span>Email Address</span>
                  </div>
                  <p className="text-white font-medium pl-7">{currentUser.email}</p>
                </div>
                <div className="bg-cyber-card p-3 rounded-lg border border-cyber-border">
                  <div className="flex items-center gap-3 text-sm text-cyber-muted mb-1">
                    <Hash className="w-4 h-4" />
                    <span>Badge Number</span>
                  </div>
                  <p className="text-white font-medium pl-7">{currentUser.badge_number}</p>
                </div>
                <div className="bg-cyber-card p-3 rounded-lg border border-cyber-border">
                  <div className="flex items-center gap-3 text-sm text-cyber-muted mb-1">
                    <Clock className="w-4 h-4" />
                    <span>Last Login</span>
                  </div>
                  <p className="text-white font-medium pl-7">{new Date(currentUser.last_login).toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-cyber-border bg-cyber-card flex justify-end">
              <button 
                onClick={(e) => { e.stopPropagation(); setShowProfileModal(false); }}
                className="px-4 py-2 bg-cyber-surface hover:bg-cyber-border text-white text-sm font-medium rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </aside>
  );
}
