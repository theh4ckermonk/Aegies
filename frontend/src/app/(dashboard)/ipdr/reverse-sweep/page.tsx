'use client';

import React from 'react';
import { Server } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRReverseSweepPage() {
  return (
    <EnrichmentToolView
      title="IP Reverse Sweep"
      subtitle="Reverse-DNS (PTR) hostname and AS number for every destination IP in the case"
      icon={<Server className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/enrich/reverse-sweep`}
      method="POST"
      actionLabel="Run Reverse Sweep"
      columns={[
        { key: 'ip', label: 'IP Address', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'ptr_record', label: 'Reverse DNS (PTR)', render: (v) => <span className="font-mono text-cyan-300">{v}</span> },
        { key: 'asn', label: 'ASN', render: (v) => <span className="font-mono text-cyber-accent">{v}</span> },
        { key: 'org', label: 'Network / Org' },
      ]}
    />
  );
}
