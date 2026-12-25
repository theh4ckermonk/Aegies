'use client';

import React from 'react';
import { Layers } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRProtocolsPage() {
  return (
    <EnrichmentToolView
      title="Protocol Analysis"
      subtitle="Breakdown of case traffic by protocol and total volume"
      icon={<Layers className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/protocols`}
      columns={[
        { key: 'protocol', label: 'Protocol', render: (v) => <span className="font-mono font-semibold text-white">{v}</span> },
        { key: 'count', label: 'Sessions / Calls', render: (v) => <span className="font-mono text-cyber-accent">{Number(v).toLocaleString()}</span> },
        { key: 'total_bytes', label: 'Total Volume', render: (v) => <span className="font-mono">{Math.round(Number(v) / 1024).toLocaleString()} KB</span> },
      ]}
    />
  );
}
