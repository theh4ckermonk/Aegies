'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BarChart3, Upload, Phone, MessageSquare, Wifi, MapPin, Clock,
  AlertTriangle, TrendingUp, Download, Filter, ArrowUpDown, Trash2, Search, UploadCloud,
  ChevronLeft, ChevronRight, FileCheck2, Activity, PhoneCall, Users, Smartphone, Save, FileText, Loader2
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip as ChartTooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, BarElement, ChartTooltip, Legend);
import { cn, formatDateTime, getStatusColor } from '@/lib/utils';
import { getActiveCase, setActiveCase, DEFAULT_ACTIVE_CASE, ActiveCaseContext } from '@/lib/case-context';
import CaseSelector, { IPDR_DATA_CHANGED_EVENT } from '@/components/ipdr/CaseSelector';
import toast from 'react-hot-toast';

import { useVirtualizer } from '@tanstack/react-virtual';

export default function IPDRPage() {
  const [activeView, setActiveView] = useState<'table' | 'analysis'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [operatorFilter, setOperatorFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalBackendRecords, setTotalBackendRecords] = useState(0);
  const [records, setRecords] = useState<any[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [caseSummary, setCaseSummary] = useState<any>(null);
  const [activeCaseId, setActiveCaseId] = useState('case-001');
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingEvidence, setIsSavingEvidence] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleSaveToEvidence = async () => {
    setIsSavingEvidence(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/cases/${activeCaseId}/save-evidence`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Failed to save evidence (${res.status})`);
      }
      const data = await res.json();
      const newItems: any[] = data.items || [];

      // Sync with localStorage evidence_list so /cases, /cases/[id], and /evidence show it immediately
      const existingRaw = localStorage.getItem('evidence_list');
      let existingList: any[] = [];
      if (existingRaw) {
        try {
          existingList = JSON.parse(existingRaw);
        } catch {
          existingList = [];
        }
      }
      const seenIds = new Set(existingList.map((e: any) => `${e.case_id}:${e.sha256_hash || e.id}`));
      const merged = [
        ...newItems.filter((item) => !seenIds.has(`${item.case_id}:${item.sha256_hash || item.id}`)),
        ...existingList,
      ];
      localStorage.setItem('evidence_list', JSON.stringify(merged));
      window.dispatchEvent(new Event('storage'));

      toast.success(`Saved ${newItems.length} IPDR file(s) to Case Evidence`);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to save IPDR data to Case Evidence');
    } finally {
      setIsSavingEvidence(false);
    }
  };

  const loadBackendData = React.useCallback(async (caseId: string, pg = 1, cat = 'all', op = 'all', q = '') => {
    try {
      const params = new URLSearchParams({
        page: String(pg),
        limit: '500',
        category: cat,
        operator: op,
      });
      if (q.trim()) params.set('search', q.trim());

      const [sumRes, recRes] = await Promise.all([
        fetch(`/api/v1/ipdr/cases/${caseId}/summary`, { cache: 'no-store' }),
        fetch(`/api/v1/ipdr/cases/${caseId}/records?${params.toString()}`, { cache: 'no-store' }),
      ]);
      if (sumRes.ok && recRes.ok) {
        const sumData = await sumRes.json();
        const recData = await recRes.json();
        setCaseSummary(sumData);
        setTotalBackendRecords(recData.total || 0);
        setRecords(recData.items || []);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, []);

  React.useEffect(() => {
    const active = getActiveCase();
    setActiveCaseId(active.id);
    loadBackendData(active.id, 1, 'all', 'all', '').finally(() => {
      setLoadingRecords(false);
    });
  }, [loadBackendData]);

  // Re-query backend when filters/page change if case has backend records
  React.useEffect(() => {
    if (caseSummary?.total_records > 0) {
      setLoadingRecords(true);
      loadBackendData(activeCaseId, page, categoryFilter, operatorFilter, searchQuery).finally(() => {
        setLoadingRecords(false);
      });
    }
  }, [activeCaseId, page, categoryFilter, operatorFilter, searchQuery, caseSummary?.total_records, loadBackendData]);

  const handleCaseSwitch = async (ctx: ActiveCaseContext) => {
    setActiveCaseId(ctx.id);
    setPage(1);
    setLoadingRecords(true);
    await loadBackendData(ctx.id, 1, categoryFilter, operatorFilter, searchQuery);
    setLoadingRecords(false);
  };

  const removeRecord = async (id: string) => {
    if (caseSummary?.total_records > 0) {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/cases/${activeCaseId}/records/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        toast.error('Failed to delete record from backend.');
        return;
      }
      setTotalBackendRecords((n) => Math.max(0, n - 1));
    }
    setRecords(prev => {
      const newRecords = prev.filter(r => r.id !== id);
      localStorage.setItem('ciip_ipdr_records', JSON.stringify(newRecords));
      return newRecords;
    });
  };

  const removeAllRecords = async () => {
    setIsUploading(true);
    try {
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/cases/${activeCaseId}/records`, { method: 'DELETE' });
      if (!res.ok) {
        toast.error('Failed to clear records from backend.');
        return;
      }
      setCaseSummary(null);
      setTotalBackendRecords(0);
      setRecords([]);
      localStorage.setItem('ciip_ipdr_records', JSON.stringify([]));
      window.dispatchEvent(new Event(IPDR_DATA_CHANGED_EVENT));
    } catch (e: any) {
      toast.error(`Failed to clear records: ${e?.message || 'Unknown error'}`);
    } finally {
      setIsUploading(false);
    }
  };

  const filteredRecords = React.useMemo(() => {
    return records.filter(r => 
      (r.source_number || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
      (r.destination_number || '').toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [records, searchQuery]);

  const callStats = {
    total: filteredRecords.length,
    voice: filteredRecords.filter(r => r.call_type === 'voice').length,
    sms: filteredRecords.filter(r => r.call_type === 'sms').length,
    data: filteredRecords.filter(r => r.call_type === 'data').length,
    totalDuration: filteredRecords.reduce((a, r) => a + (r.duration_seconds || 0), 0),
    uniqueNumbers: new Set(filteredRecords.flatMap(r => [r.source_number, r.destination_number]).filter(Boolean)).size,
    lateNightCalls: filteredRecords.filter(r => {
      const timeStr = r.start_time;
      if (!timeStr) return false;
      const h = new Date(timeStr).getHours();
      return h >= 22 || h <= 5;
    }).length,
  };

  const analysisData = React.useMemo(() => {
    const freq: Record<string, { count: number, ips: Set<string> }> = {};
    filteredRecords.forEach(r => {
      const dest = r.destination_number;
      if (dest) {
        if (!freq[dest]) freq[dest] = { count: 0, ips: new Set() };
        freq[dest].count++;
        if (r.destination_ip) freq[dest].ips.add(r.destination_ip);
      }
    });
    const topContacts = Object.entries(freq)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 4)
      .map(([number, data], i) => {
        const ipString = data.ips.size > 0 ? Array.from(data.ips).join(', ') : '';
        return { 
          number, 
          calls: data.count, 
          ips: ipString,
          label: i === 0 ? 'Most contacted' : 'Contact' 
        };
      });
    const maxCalls = topContacts.length > 0 ? topContacts[0].calls : 1;

    const sorted = [...filteredRecords].sort((a, b) => new Date(a.start_time || 0).getTime() - new Date(b.start_time || 0).getTime());
    const cellMovements: string[] = [];
    sorted.forEach(r => {
      if (r.cell_id && (cellMovements.length === 0 || cellMovements[cellMovements.length - 1] !== r.cell_id)) {
        cellMovements.push(r.cell_id);
      }
    });
    const recentMovements = cellMovements.slice(-4);

    const patterns = [];
    const lateCalls = filteredRecords.filter(r => {
      const timeStr = r.start_time;
      if (!timeStr) return false;
      const h = new Date(timeStr).getHours();
      return h >= 22 || h <= 5;
    });
    if (lateCalls.length > 0) {
      patterns.push({
        pattern: `Late-night calls (${lateCalls.length})`,
        risk: 'high',
        details: `Found calls at unusual hours`
      });
    }

    const longCalls = filteredRecords.filter(r => r.duration_seconds > 1800);
    if (longCalls.length > 0) {
      patterns.push({
        pattern: `Long duration calls (${longCalls.length})`,
        risk: 'medium',
        details: `Found calls lasting over 30 minutes`
      });
    }

    if (cellMovements.length >= 3) {
      patterns.push({
        pattern: `Frequent cell tower changes`,
        risk: 'medium',
        details: `Subject moved between ${cellMovements.length} towers`
      });
    }

    if (patterns.length === 0) {
      patterns.push({
        pattern: 'No suspicious patterns detected',
        risk: 'low',
        details: 'All communications appear normal based on rules'
      });
    }

    const hourlyCounts = Array(24).fill(0);
    filteredRecords.forEach(r => {
      if (r.start_time) {
        const h = new Date(r.start_time).getHours();
        if (!Number.isNaN(h)) hourlyCounts[h]++;
      }
    });

    const voipHits = filteredRecords.filter(r => r.app_category === 'voip').length;
    const vpnHits = filteredRecords.filter(r => r.app_category === 'vpn').length;

    const patternMetrics = {
      lateNight: lateCalls.length,
      longDuration: longCalls.length,
      towerSwitches: cellMovements.length,
      voipHits,
      vpnHits,
    };

    return { topContacts, maxCalls, recentMovements, patterns, hourlyCounts, patternMetrics };
  }, [filteredRecords]);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles = Array.from(files).filter((f) => /\.(csv|xlsx|xlsm)$/i.test(f.name));
    if (validFiles.length === 0) {
      toast.error('Only CSV or XLSX files are supported.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsUploading(true);
    setUploadProgress(30);

    try {
      const formData = new FormData();
      formData.append('case_id', activeCaseId);
      validFiles.forEach((f) => formData.append('files', f, f.name));

      setUploadProgress(65);
      const backendBase = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendBase}/api/v1/ipdr/upload`, {
        method: 'POST',
        body: formData,
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `Upload failed (${res.status})`);
      }

      const data = await res.json();
      setUploadProgress(100);

      const [sumRes, recRes] = await Promise.all([
        fetch(`/api/v1/ipdr/cases/${activeCaseId}/summary`, { cache: 'no-store' }),
        fetch(`/api/v1/ipdr/cases/${activeCaseId}/records?page=1&limit=500`, { cache: 'no-store' }),
      ]);
      if (sumRes.ok && recRes.ok) {
        const sumData = await sumRes.json();
        const recData = await recRes.json();
        setCaseSummary(sumData);
        setRecords(recData.items || []);
      }

      const dupFiles = (data.files || []).filter((f: any) => f.status === 'duplicate').length;
      if (data.records_inserted > 0) {
        toast.success(`Successfully imported ${data.records_inserted} records (${data.duplicates_skipped} duplicates skipped).`);
      } else if (dupFiles > 0) {
        toast.error('This file is already loaded in the active case (SHA-256 duplicate).');
      } else {
        toast.error('No new records were found in the uploaded file(s).');
      }
    } catch (error: any) {
      console.error(error);
      toast.error(`Upload failed: ${error.message || 'Unknown error'}`);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const exportReport = () => {
    if (filteredRecords.length === 0) {
      toast.error("No records to export.");
      return;
    }

    const uniqueIPs = new Set(filteredRecords.flatMap(r => [r.source_ip, r.destination_ip]).filter(Boolean));
    
    // Map every number to its IPs
    const numberToIPs: Record<string, Set<string>> = {};
    filteredRecords.forEach(r => {
      if (r.source_number) {
        if (!numberToIPs[r.source_number]) numberToIPs[r.source_number] = new Set();
        if (r.source_ip) numberToIPs[r.source_number].add(r.source_ip);
      }
      if (r.destination_number) {
        if (!numberToIPs[r.destination_number]) numberToIPs[r.destination_number] = new Set();
        if (r.destination_ip) numberToIPs[r.destination_number].add(r.destination_ip);
      }
    });

    const timestamp = new Date().getTime();
    const dateStr = new Date().toLocaleString();
    const totalDurationMins = Math.round(callStats.totalDuration / 60);

    let report = `================================================================================\n`;
    report += `          AEGIS CYBER INVESTIGATION & INTELLIGENCE PLATFORM (CIIP)\n`;
    report += `                      IPDR FORENSIC ANALYSIS BRIEF\n`;
    report += `================================================================================\n`;
    report += `Generated On   : ${dateStr}\n`;
    report += `Reference ID   : CIIP-IPDR-${timestamp}\n`;
    report += `Classification : CONFIDENTIAL / FOR OFFICIAL USE ONLY\n`;
    report += `================================================================================\n\n`;
    
    report += `1. EXECUTIVE SUMMARY\n`;
    report += `--------------------------------------------------------------------------------\n`;
    report += `This report summarizes the communication telemetry and network resolution data \n`;
    report += `extracted from the provided IP Detail Records (IPDR). The dataset comprises \n`;
    report += `${callStats.total} total communication events across ${callStats.uniqueNumbers} unique telephony entities. \n`;
    report += `A total of ${uniqueIPs.size} distinct IP addresses were resolved during analysis.\n`;
    report += `Cumulative communication duration is ${totalDurationMins} minutes, with ${callStats.lateNightCalls} events \n`;
    report += `occurring outside standard operating hours.\n\n`;

    report += `2. THREAT & BEHAVIORAL PATTERNS\n`;
    report += `--------------------------------------------------------------------------------\n`;
    if (analysisData.patterns.length > 0) {
      analysisData.patterns.forEach(p => {
        report += `[!] Severity: ${p.risk.toUpperCase()} | Type: ${p.pattern}\n`;
        report += `    Details: ${p.details}\n\n`;
      });
    } else {
      report += `[i] No anomalous behavioral patterns detected within the current dataset.\n\n`;
    }

    report += `3. PRIMARY TARGETS / FREQUENT CONTACTS\n`;
    report += `--------------------------------------------------------------------------------\n`;
    if (analysisData.topContacts.length > 0) {
      analysisData.topContacts.forEach(c => {
        const ipText = c.ips ? c.ips : 'Unresolved';
        report += `- Entity ID  : ${c.number}\n`;
        report += `  Network IPs: ${ipText}\n`;
        report += `  Engagement : ${c.calls} interactions (${c.label})\n\n`;
      });
    } else {
      report += `[i] Insufficient data to determine primary communication targets.\n\n`;
    }

    report += `4. GEOSPATIAL INTELLIGENCE (CELL TOWER TRAJECTORY)\n`;
    report += `--------------------------------------------------------------------------------\n`;
    if (analysisData.recentMovements.length > 0) {
      report += `Recent movement trajectory indicates transitions across the following sectors:\n`;
      report += `[ ${analysisData.recentMovements.join('  >>>  ')} ]\n\n`;
    } else {
      report += `[i] No definitive spatial movement or cell tower handoffs detected.\n\n`;
    }

    report += `5. COMPREHENSIVE ENTITY-TO-IP RESOLUTION DIRECTORY\n`;
    report += `--------------------------------------------------------------------------------\n`;
    report += `The following index maps all extracted telephony endpoints to their correlated \n`;
    report += `network addresses (IPv4/IPv6) observed during the collection window.\n\n`;
    
    Object.entries(numberToIPs)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .forEach(([num, ips]) => {
        const ipStr = ips.size > 0 ? Array.from(ips).join(', ') : 'N/A';
        report += `[+] Entity: ${num}\n`;
        report += `    Resolved IPs: ${ipStr}\n\n`;
      });

    report += `================================================================================\n`;
    report += `                         *** END OF FORENSIC BRIEF ***\n`;
    report += `================================================================================\n`;

    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CIIP_IPDR_Forensic_Brief_${timestamp}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPdfReport = () => {
    if (filteredRecords.length === 0 && !caseSummary?.total_records) {
      toast.error('No records to export.');
      return;
    }

    const active = getActiveCase();
    const doc = new jsPDF({ orientation: 'landscape' });

    doc.setFontSize(18);
    doc.text('AEGIS / CIIP — IPDR Forensic Analysis Report', 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Case: ${active.case_number} (${active.id})  |  Generated: ${new Date().toLocaleString()}`, 14, 25);

    autoTable(doc, {
      startY: 31,
      head: [['Total Records', 'Unique MSISDNs', 'Files Loaded', 'Duration (Page)', 'Late Night Calls (Page)']],
      body: [[
        String((caseSummary?.total_records ?? callStats.total).toLocaleString()),
        String((caseSummary?.unique_msisdns ?? callStats.uniqueNumbers).toLocaleString()),
        String(caseSummary?.files_loaded ?? 1),
        `${Math.round(callStats.totalDuration / 60)}m`,
        String(callStats.lateNightCalls),
      ]],
      theme: 'grid',
      headStyles: { fillColor: [14, 116, 144] },
    });

    const afterSummaryY = (doc as any).lastAutoTable.finalY + 8;
    doc.setFontSize(12);
    doc.setTextColor(0);
    doc.text('Suspicious Patterns & Top Contacts', 14, afterSummaryY);

    autoTable(doc, {
      startY: afterSummaryY + 4,
      head: [['Pattern', 'Risk', 'Details']],
      body: analysisData.patterns.map((p) => [p.pattern, p.risk.toUpperCase(), p.details]),
      theme: 'grid',
      headStyles: { fillColor: [180, 83, 9] },
    });

    const afterPatternsY = (doc as any).lastAutoTable.finalY + 8;
    doc.setFontSize(12);
    doc.text(`IPDR / CDR Records (Top ${Math.min(100, filteredRecords.length)} shown)`, 14, afterPatternsY);

    autoTable(doc, {
      startY: afterPatternsY + 4,
      head: [['Source / MSISDN', 'Destination', 'Type / App', 'Start Time', 'Duration', 'Cell ID', 'IMEI']],
      body: filteredRecords.slice(0, 100).map((r) => [
        r.source_number || 'Unknown',
        `${r.destination_number || '-'}${r.destination_port ? ':' + r.destination_port : ''}`,
        r.app_name || r.app_category || r.call_type || '-',
        r.start_time ? formatDateTime(r.start_time) : '-',
        `${r.duration_seconds || 0}s`,
        r.cell_id || '-',
        r.imei || '-',
      ]),
      theme: 'striped',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [15, 23, 42] },
    });

    doc.save(`CIIP_IPDR_Report_${active.case_number}_${Date.now()}.pdf`);
    toast.success('PDF report downloaded');
  };

  const parentRef = React.useRef<HTMLDivElement>(null);
  const rowVirtualizer = useVirtualizer({
    count: filteredRecords.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 45,
    overscan: 10,
  });

  return (
    <div suppressHydrationWarning className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#1f232d]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#3b82f6]" />
            IPDR Analyzer
          </h1>
          <p className="text-xs font-mono text-[#9ca3af] mt-1">
            {caseSummary?.total_records > 0
              ? `${caseSummary.files_loaded} file(s) · ${caseSummary.total_records.toLocaleString()} records · ${caseSummary.unique_msisdns} MSISDN(s)`
              : 'IP Detail Records & Call Data Record analysis'}
          </p>
        </div>
        <div className="flex flex-col gap-2 items-end">
          <div className="flex flex-wrap gap-2 items-center">
            <CaseSelector onChange={handleCaseSwitch} />
            <Link href="/ipdr/upload" className="cyber-btn-secondary text-sm flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-cyber-accent" /> Upload Data
            </Link>
            <button className="cyber-btn-secondary text-sm text-red-400 hover:text-red-300 border-red-900/30 hover:border-red-500/50 hover:bg-red-900/20" onClick={removeAllRecords}>
              <Trash2 className="w-4 h-4" /> Remove All
            </button>
            <button className="cyber-btn-secondary text-sm" onClick={exportReport}>
              <Download className="w-4 h-4" /> Export
            </button>
            <button className="cyber-btn-secondary text-sm text-cyan-300 border-cyan-500/30" onClick={exportPdfReport}>
              <FileText className="w-4 h-4" /> Export PDF
            </button>
            <button
              className="cyber-btn-secondary text-sm text-emerald-400 hover:text-emerald-300 border-emerald-500/30 hover:border-emerald-400/60"
              onClick={handleSaveToEvidence}
              disabled={isSavingEvidence || (totalBackendRecords === 0 && records.length === 0)}
              title="Save loaded IPDR dataset to Case Evidence"
            >
              <Save className="w-4 h-4" /> {isSavingEvidence ? 'Saving...' : 'Save to Evidence'}
            </button>
            
            <input 
              type="file" 
              accept=".csv,.xlsx,.xlsm" 
              multiple
              className="hidden" 
              ref={fileInputRef} 
              onChange={handleImport} 
            />
            <button 
              className="cyber-btn-primary text-sm flex items-center gap-2 min-w-[140px] justify-center"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              <Upload className="w-4 h-4" /> 
              {isUploading ? `${uploadProgress}%` : 'Import Data'}
            </button>
          </div>
          {isUploading && (
            <div className="w-full bg-cyber-surface rounded-full h-1.5 overflow-hidden">
              <div 
                className="bg-cyber-accent h-1.5 transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Records', value: (caseSummary?.total_records ?? callStats.total).toLocaleString(), icon: Phone, color: 'text-cyan-400' },
          { label: 'Unique Numbers', value: (caseSummary?.unique_msisdns ?? callStats.uniqueNumbers).toLocaleString(), icon: MessageSquare, color: 'text-purple-400' },
          { label: 'Total Duration (Page)', value: `${Math.round(callStats.totalDuration / 60)}m`, icon: Clock, color: 'text-amber-400' },
          { label: 'Late Night Calls (Page)', value: callStats.lateNightCalls, icon: AlertTriangle, color: 'text-red-400' },
        ].map(stat => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="cyber-card-flat">
              <div className="flex items-center gap-3">
                <Icon className={cn('w-5 h-5', stat.color)} />
                <div>
                  <p className={cn('text-xl font-bold', stat.color)}>{stat.value}</p>
                  <p className="text-[10px] text-cyber-muted uppercase tracking-wider">{stat.label}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Core Sub-page Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Activity Analysis', href: '/ipdr/activity', icon: Activity, desc: 'Per-subscriber timeline' },
          { label: 'VOIP Analysis', href: '/ipdr/voip', icon: PhoneCall, desc: 'WhatsApp, Meet, Telegram' },
          { label: 'B-Party Detection', href: '/ipdr/b-party', icon: Users, desc: 'Cross-match numbers' },
          { label: 'Device Change', href: '/ipdr/device-change', icon: Smartphone, desc: 'IMEI & IMSI switches' },
        ].map((nav) => {
          const NavIcon = nav.icon;
          return (
            <Link
              key={nav.href}
              href={nav.href}
              className="cyber-card-flat py-3 px-4 hover:border-cyber-accent/40 transition-colors flex items-center gap-3 group"
            >
              <NavIcon className="w-4 h-4 text-cyber-accent flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white group-hover:text-cyber-accent truncate">{nav.label}</p>
                <p className="text-[10px] text-cyber-muted truncate">{nav.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Controls: View Toggle, Category/Operator Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 bg-cyber-surface rounded-lg p-1 w-fit">
          <button
            onClick={() => setActiveView('table')}
            className={cn('px-4 py-2 rounded-md text-xs font-medium transition-all',
              activeView === 'table' ? 'bg-cyber-accent/10 text-cyber-accent border border-cyber-accent/30' : 'text-cyber-muted hover:text-cyber-text'
            )}
          >
            Records Table
          </button>
          <button
            onClick={() => setActiveView('analysis')}
            className={cn('px-4 py-2 rounded-md text-xs font-medium transition-all',
              activeView === 'analysis' ? 'bg-cyber-accent/10 text-cyber-accent border border-cyber-accent/30' : 'text-cyber-muted hover:text-cyber-text'
            )}
          >
            Pattern Analysis
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['all', 'voip', 'vpn', 'web', 'apps', 'crypto', 'other'].map((cat) => (
            <button
              key={cat}
              onClick={() => { setCategoryFilter(cat); setPage(1); }}
              className={cn(
                'px-2.5 py-1.5 rounded-md text-[11px] font-medium uppercase border transition-colors',
                categoryFilter === cat
                  ? 'bg-cyber-accent/15 text-cyber-accent border-cyber-accent/40'
                  : 'bg-cyber-surface text-cyber-muted border-cyber-border hover:text-white'
              )}
            >
              {cat}
            </button>
          ))}
          <select
            value={operatorFilter}
            onChange={(e) => { setOperatorFilter(e.target.value); setPage(1); }}
            className="bg-cyber-surface border border-cyber-border rounded-md px-2.5 py-1.5 text-xs text-cyber-text"
          >
            <option value="all">All Operators</option>
            <option value="airtel">Airtel</option>
            <option value="jio">Jio</option>
            <option value="vi">Vi</option>
            <option value="unknown">Generic</option>
          </select>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
          <input
            type="text"
            placeholder="Search numbers, IPs, apps..."
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            className="pl-9 pr-4 py-2 bg-cyber-surface border border-cyber-border rounded-md text-sm text-cyber-text focus:outline-none focus:border-cyber-accent min-w-[230px]"
          />
        </div>
      </div>

      {loadingRecords || isUploading ? (
        <div className="cyber-card-flat flex flex-col items-center justify-center h-[420px] space-y-4">
          <Loader2 className="w-10 h-10 text-cyber-accent animate-spin" />
          <p className="text-sm text-cyber-muted animate-pulse font-mono">
            {isUploading ? 'Processing IPDR / CDR dataset...' : 'Loading IPDR records & pattern analytics...'}
          </p>
        </div>
      ) : activeView === 'table' ? (
        /* Records Table */
        <div className="cyber-card-flat p-0 flex flex-col h-[600px] border border-cyber-border rounded-xl">
          {/* Custom Table Header */}
          <div className="grid grid-cols-[1.5fr_1.5fr_0.8fr_1.5fr_1fr_1fr_1.5fr_1fr_0.5fr] gap-4 px-4 py-3 border-b border-cyber-border bg-cyber-bg text-xs font-semibold text-cyber-muted tracking-wider uppercase">
            <div>Source Number</div>
            <div>Destination</div>
            <div>Type</div>
            <div>Start Time</div>
            <div>Duration</div>
            <div>Cell ID</div>
            <div>Location</div>
            <div>IMEI</div>
            <div>Actions</div>
          </div>
          
          <div className="overflow-auto flex-1 custom-scrollbar" ref={parentRef}>
            <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative', width: '100%' }}>
              {rowVirtualizer.getVirtualItems().map(virtualRow => {
                const record = filteredRecords[virtualRow.index];
                return (
                  <div 
                    key={record.id || Math.random().toString()}
                    className="grid grid-cols-[1.5fr_1.5fr_0.8fr_1.5fr_1fr_1fr_1.5fr_1fr_0.5fr] gap-4 px-4 items-center border-b border-cyber-border/30 hover:bg-cyber-surface/50 transition-colors"
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`,
                      height: `${virtualRow.size}px`
                    }}
                  >
                    <div>
                      <span className="font-mono text-xs text-cyber-text block truncate">{record.source_number || 'Unknown'}</span>
                      {record.operator && record.operator !== 'unknown' && (
                        <span className="text-[10px] uppercase text-cyber-accent font-mono">{record.operator}</span>
                      )}
                    </div>
                    <div>
                      <span className="font-mono text-xs text-cyber-text block truncate">
                        {record.destination_number || 'Unknown'}
                        {record.destination_port ? `:${record.destination_port}` : ''}
                      </span>
                      {record.app_name && (
                        <span className="text-[10px] text-cyber-muted truncate block">{record.app_name}</span>
                      )}
                    </div>
                    <div>
                      <span className={cn('cyber-badge text-[10px]',
                        record.call_type === 'voice' ? 'badge-success' :
                        record.call_type === 'sms' ? 'badge-warning' :
                        record.app_category === 'voip' ? 'badge-purple' :
                        record.app_category === 'vpn' ? 'badge-danger' : 'badge-info'
                      )}>
                        {record.app_category && record.app_category !== 'other' ? record.app_category : (record.call_type || 'data')}
                      </span>
                    </div>
                    <div><span className="text-xs text-cyber-muted">{formatDateTime(record.start_time)}</span></div>
                    <div>
                      <span className={cn('text-xs font-mono',
                        (record.duration_seconds || 0) > 1800 ? 'text-amber-400' : 'text-cyber-text-dim'
                      )}>
                        {Math.floor((record.duration_seconds || 0) / 60)}m {(record.duration_seconds || 0) % 60}s
                      </span>
                    </div>
                    <div><span className="text-xs font-mono text-cyber-muted">{record.cell_id || '-'}</span></div>
                    <div>
                      <span className="text-xs text-cyber-text-dim flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 flex-shrink-0" /> {record.cell_location || record.nat_public_ip || '-'}
                      </span>
                    </div>
                    <div><span className="text-xs font-mono text-cyber-muted">{record.imei || '-'}</span></div>
                    <div>
                      <button 
                        className="p-1 hover:bg-cyber-surface rounded text-cyber-muted hover:text-red-400 transition-colors"
                        onClick={() => removeRecord(record.id)}
                        title="Remove Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {totalBackendRecords > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-cyber-border bg-cyber-surface/40 text-xs text-cyber-muted">
              <span>
                Showing {((page - 1) * 500) + 1}–{Math.min(page * 500, totalBackendRecords)} of {totalBackendRecords.toLocaleString()} records
              </span>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-cyber-border bg-cyber-bg disabled:opacity-40 hover:text-white flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="font-mono">Page {page}</span>
                <button
                  disabled={page * 500 >= totalBackendRecords}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-2.5 py-1 rounded border border-cyber-border bg-cyber-bg disabled:opacity-40 hover:text-white flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Pattern Analysis */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Suspicious Patterns */}
          <div className="cyber-card-flat space-y-5">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Suspicious Patterns Detected
            </h3>

            {/* Pattern Breakdown Graph */}
            <div className="bg-cyber-bg p-3 rounded-lg border border-cyber-border">
              <p className="text-[11px] text-cyber-muted uppercase tracking-wider mb-2">Pattern & Anomaly Breakdown</p>
              <div className="h-44">
                <Bar
                  data={{
                    labels: ['Late-Night (22-05h)', 'Long (>30m)', 'Tower Switches', 'VOIP', 'VPN/Tor'],
                    datasets: [
                      {
                        label: 'Detected Events',
                        data: [
                          analysisData.patternMetrics.lateNight,
                          analysisData.patternMetrics.longDuration,
                          analysisData.patternMetrics.towerSwitches,
                          analysisData.patternMetrics.voipHits,
                          analysisData.patternMetrics.vpnHits,
                        ],
                        backgroundColor: [
                          'rgba(239, 68, 68, 0.7)',
                          'rgba(245, 158, 11, 0.7)',
                          'rgba(6, 182, 212, 0.7)',
                          'rgba(168, 85, 247, 0.7)',
                          'rgba(244, 63, 94, 0.7)',
                        ],
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { display: false } },
                      y: { ticks: { color: '#94a3b8', font: { size: 10 } }, grid: { color: 'rgba(148,163,184,0.1)' } },
                    },
                  }}
                />
              </div>
            </div>

            {/* 24-Hour Activity Pattern Graph */}
            <div className="bg-cyber-bg p-3 rounded-lg border border-cyber-border">
              <p className="text-[11px] text-cyber-muted uppercase tracking-wider mb-2">
                24-Hour Pattern (Amber = Late-Night Window)
              </p>
              <div className="h-36">
                <Bar
                  data={{
                    labels: Array.from({ length: 24 }, (_, h) => `${h}h`),
                    datasets: [
                      {
                        label: 'Events',
                        data: analysisData.hourlyCounts,
                        backgroundColor: Array.from({ length: 24 }, (_, h) =>
                          h >= 22 || h <= 5 ? 'rgba(245, 158, 11, 0.75)' : 'rgba(6, 182, 212, 0.65)'
                        ),
                        borderRadius: 3,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { ticks: { color: '#94a3b8', font: { size: 9 } }, grid: { display: false } },
                      y: { ticks: { color: '#94a3b8', font: { size: 9 } }, grid: { color: 'rgba(148,163,184,0.1)' } },
                    },
                  }}
                />
              </div>
            </div>

            <div className="space-y-3">
              {analysisData.patterns.map((p, i) => (
                <div key={i} className="flex items-start gap-3 p-3 bg-cyber-bg rounded-lg border border-cyber-border">
                  <AlertTriangle className={cn('w-4 h-4 flex-shrink-0 mt-0.5',
                    p.risk === 'high' ? 'text-red-400' : p.risk === 'medium' ? 'text-amber-400' : 'text-green-400'
                  )} />
                  <div className="flex-1">
                    <p className="text-sm text-cyber-text">{p.pattern}</p>
                    <p className="text-xs text-cyber-muted mt-0.5">{p.details}</p>
                  </div>
                  <span className={cn('cyber-badge text-[10px] flex-shrink-0', getStatusColor(p.risk))}>{p.risk}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Call frequency by hour */}
          <div className="cyber-card-flat">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-4">
              <TrendingUp className="w-4 h-4 text-cyber-accent" />
              Communication Frequency
            </h3>
            <div className="space-y-3">
              {/* Dynamic bar chart */}
              {analysisData.topContacts.map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs font-mono text-cyber-text w-36 flex-shrink-0">{item.number}</span>
                  <div className="flex-1 h-6 bg-cyber-surface rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500/40 to-cyan-500/20 rounded-full flex items-center px-2"
                      style={{ width: `${Math.max(5, (item.calls / Math.max(1, analysisData.maxCalls)) * 100)}%` }}
                    >
                      <span className="text-[10px] text-cyan-300 font-mono">{item.calls}</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-cyber-muted w-20 text-right">{item.label}</span>
                </div>
              ))}
              {analysisData.topContacts.length === 0 && (
                <p className="text-sm text-cyber-muted italic">No communication records found.</p>
              )}
            </div>

            {/* Cell tower movement */}
            <div className="mt-6 pt-4 border-t border-cyber-border">
              <h4 className="text-xs font-semibold text-white mb-3">Recent Cell Tower Movement</h4>
              <div className="flex items-center gap-2">
                {analysisData.recentMovements.length > 0 ? analysisData.recentMovements.map((cell, i) => (
                  <React.Fragment key={`${cell}-${i}`}>
                    <div className="text-center">
                      <div className="w-10 h-10 bg-cyber-bg rounded-lg border border-cyber-border flex items-center justify-center">
                        <Wifi className="w-4 h-4 text-cyber-accent" />
                      </div>
                      <p className="text-[8px] text-cyber-muted mt-1">{cell.split('-').pop()}</p>
                    </div>
                    {i < analysisData.recentMovements.length - 1 && <div className="w-6 h-px bg-cyber-accent/30" />}
                  </React.Fragment>
                )) : (
                  <p className="text-sm text-cyber-muted italic">No cell tower data available.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
