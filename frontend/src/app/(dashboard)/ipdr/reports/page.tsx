'use client';

import React, { useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, FileJson, FileText, FileType2, Loader2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getActiveCase } from '@/lib/case-context';
import CaseSelector from '@/components/ipdr/CaseSelector';
import { formatDateTime } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function IPDRReportsPage() {
  const [summary, setSummary] = useState<any>(null);
  const [caseId, setCaseId] = useState('case-001');
  const [caseNumber, setCaseNumber] = useState('CIIP-2026-0147');
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const loadSummary = (id: string) => {
    fetch(`/api/v1/ipdr/cases/${id}/summary`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setSummary(d));
  };

  useEffect(() => {
    const active = getActiveCase();
    setCaseId(active.id);
    setCaseNumber(active.case_number);
    loadSummary(active.id);
  }, []);

  const handleExportPdf = async () => {
    setGeneratingPdf(true);
    try {
      const [sumRes, recRes, monRes] = await Promise.all([
        fetch(`/api/v1/ipdr/cases/${caseId}/summary`, { cache: 'no-store' }),
        fetch(`/api/v1/ipdr/cases/${caseId}/records?page=1&limit=150`, { cache: 'no-store' }),
        fetch(`/api/v1/ipdr/cases/${caseId}/monitoring`, { cache: 'no-store' }),
      ]);
      const sumData = sumRes.ok ? await sumRes.json() : summary;
      const recData = recRes.ok ? await recRes.json() : { items: [] };
      const monData = monRes.ok ? await monRes.json() : { alerts: [] };

      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(18);
      doc.text('AEGIS / CIIP — IPDR Forensic Case Report', 14, 18);
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Case: ${caseNumber} (${caseId})  |  Generated: ${new Date().toLocaleString()}`, 14, 25);

      autoTable(doc, {
        startY: 31,
        head: [['Files Loaded', 'Total Records', 'Unique MSISDNs', 'Date Start', 'Date End']],
        body: [[
          String(sumData?.files_loaded ?? 0),
          String((sumData?.total_records ?? 0).toLocaleString()),
          String((sumData?.unique_msisdns ?? 0).toLocaleString()),
          sumData?.date_range?.start ? formatDateTime(sumData.date_range.start) : '-',
          sumData?.date_range?.end ? formatDateTime(sumData.date_range.end) : '-',
        ]],
        theme: 'grid',
        headStyles: { fillColor: [14, 116, 144] },
      });

      if (monData?.alerts?.length > 0) {
        const y = (doc as any).lastAutoTable.finalY + 8;
        doc.setFontSize(12);
        doc.setTextColor(0);
        doc.text(`Monitoring Alerts (${monData.alerts.length})`, 14, y);
        autoTable(doc, {
          startY: y + 4,
          head: [['Severity', 'Rule', 'Subscriber', 'Detail', 'Timestamp']],
          body: monData.alerts.slice(0, 30).map((a: any) => [
            a.severity, a.rule, a.entity, a.detail, a.timestamp ? formatDateTime(a.timestamp) : '-',
          ]),
          theme: 'grid',
          styles: { fontSize: 8 },
          headStyles: { fillColor: [185, 28, 28] },
        });
      }

      const recY = (doc as any).lastAutoTable.finalY + 8;
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text(`IPDR / CDR Records (First ${(recData.items || []).length})`, 14, recY);
      autoTable(doc, {
        startY: recY + 4,
        head: [['MSISDN', 'Destination', 'App / Category', 'Protocol', 'Timestamp', 'Duration', 'Cell ID', 'IMEI']],
        body: (recData.items || []).map((r: any) => [
          r.source_number || '-',
          `${r.destination_number || '-'}${r.destination_port ? ':' + r.destination_port : ''}`,
          r.app_name || r.app_category || '-',
          r.protocol || r.call_type || '-',
          r.start_time ? formatDateTime(r.start_time) : '-',
          `${r.duration_seconds || 0}s`,
          r.cell_id || '-',
          r.imei || '-',
        ]),
        theme: 'striped',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [15, 23, 42] },
      });

      doc.save(`CIIP_IPDR_Report_${caseNumber}.pdf`);
      toast.success('PDF report generated');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to generate PDF report');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <FileDown className="w-7 h-7 text-cyber-accent" />
            IPDR Reports
          </h1>
          <p className="text-sm text-cyber-muted mt-1">
            Export case IPDR/CDR analysis as PDF, CSV, JSON, or Excel (XLSX)
          </p>
        </div>
        <CaseSelector
          onChange={(ctx) => {
            setCaseId(ctx.id);
            setCaseNumber(ctx.case_number);
            loadSummary(ctx.id);
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={handleExportPdf}
          disabled={generatingPdf}
          className="cyber-card-flat hover:border-red-400/50 transition-colors flex items-center gap-4 text-left"
        >
          {generatingPdf ? <Loader2 className="w-8 h-8 text-red-400 animate-spin" /> : <FileType2 className="w-8 h-8 text-red-400" />}
          <div>
            <p className="text-sm font-semibold text-white">{generatingPdf ? 'Generating...' : 'Export PDF'}</p>
            <p className="text-xs text-cyber-muted">Court-ready formatted report</p>
          </div>
        </button>

        <a
          href={`/api/v1/ipdr/cases/${caseId}/export?format=csv`}
          className="cyber-card-flat hover:border-cyber-accent/50 transition-colors flex items-center gap-4"
        >
          <FileText className="w-8 h-8 text-cyan-400" />
          <div>
            <p className="text-sm font-semibold text-white">Export CSV</p>
            <p className="text-xs text-cyber-muted">Universal comma-separated table</p>
          </div>
        </a>

        <a
          href={`/api/v1/ipdr/cases/${caseId}/export?format=json`}
          className="cyber-card-flat hover:border-cyber-accent/50 transition-colors flex items-center gap-4"
        >
          <FileJson className="w-8 h-8 text-purple-400" />
          <div>
            <p className="text-sm font-semibold text-white">Export JSON</p>
            <p className="text-xs text-cyber-muted">Structured machine-readable dump</p>
          </div>
        </a>

        <a
          href={`/api/v1/ipdr/cases/${caseId}/export?format=xlsx`}
          className="cyber-card-flat hover:border-cyber-accent/50 transition-colors flex items-center gap-4"
        >
          <FileSpreadsheet className="w-8 h-8 text-emerald-400" />
          <div>
            <p className="text-sm font-semibold text-white">Export Excel (XLSX)</p>
            <p className="text-xs text-cyber-muted">Formatted workbook for court/briefs</p>
          </div>
        </a>
      </div>

      {summary && (
        <div className="cyber-card-flat text-xs text-cyber-muted">
          Active Case: <span className="font-mono text-white">{caseNumber}</span> ·{' '}
          {summary.files_loaded || 0} file(s) · {(summary.total_records || 0).toLocaleString()} record(s) ·{' '}
          {summary.unique_msisdns || 0} MSISDN(s)
        </div>
      )}
    </div>
  );
}
