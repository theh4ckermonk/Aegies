'use client';

import React from 'react';
import { Network } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRPortsPage() {
  return (
    <EnrichmentToolView
      title="Port Traffic"
      subtitle="Traffic grouped by destination IP address and port, with mapped service"
      icon={<Network className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/ports`}
      columns={[
        { key: 'destination_ip', label: 'Destination IP', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'destination_port', label: 'Port', render: (v) => <span className="font-mono text-cyan-400">{v}</span> },
        { key: 'service', label: 'Service', render: (v) => <span className="cyber-badge badge-info text-[10px]">{v}</span> },
        { key: 'count', label: 'Hits', render: (v) => <span className="font-mono">{v}</span> },
        { key: 'total_bytes', label: 'Bytes', render: (v) => <span className="font-mono">{Math.round(Number(v) / 1024)} KB</span> },
      ]}
    />
  );
}
