'use client';

import React from 'react';
import { Landmark } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRBankingPage() {
  return (
    <EnrichmentToolView
      title="Banking Activity"
      subtitle="Sessions to banking cores and payment gateway networks matched offline"
      icon={<Landmark className="w-7 h-7 text-emerald-400" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/forensics/banking`}
      columns={[
        { key: 'msisdn', label: 'MSISDN', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'timestamp', label: 'Timestamp', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
        { key: 'destination_ip', label: 'Destination IP', render: (v, r) => <span className="font-mono text-emerald-300">{v}{r.destination_port ? `:${r.destination_port}` : ''}</span> },
        { key: 'institution', label: 'Bank / Payment Gateway', render: (v) => <span className="cyber-badge badge-success text-[10px]">{v}</span> },
        { key: 'country', label: 'Country' },
      ]}
    />
  );
}
