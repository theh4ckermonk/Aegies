'use client';

import React from 'react';
import { Combine } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRCombinedPage() {
  return (
    <EnrichmentToolView
      title="CDR + IPDR Combined"
      subtitle="Unified chronological timeline of calls & SMS (CDR) alongside internet sessions (IPDR)"
      icon={<Combine className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/combined?page=1&limit=500`}
      columns={[
        {
          key: 'source_kind',
          label: 'Source',
          render: (v) => (
            <span className={`cyber-badge text-[10px] ${v === 'CDR' ? 'badge-success' : 'badge-info'}`}>{v}</span>
          ),
        },
        { key: 'timestamp', label: 'Timestamp', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
        { key: 'msisdn', label: 'Subscriber', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'destination', label: 'Destination', render: (v, r) => <span className="font-mono text-cyan-300">{v}{r.destination_port ? `:${r.destination_port}` : ''}</span> },
        { key: 'protocol_type', label: 'Type / Protocol' },
        { key: 'app_name', label: 'App / Service' },
        { key: 'duration_seconds', label: 'Duration', render: (v) => <span className="font-mono">{v}s</span> },
        { key: 'cell_id', label: 'Cell ID', render: (v) => <span className="font-mono text-cyber-muted">{v || '-'}</span> },
      ]}
    />
  );
}
