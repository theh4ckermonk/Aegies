'use client';

import React from 'react';
import { Coins } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRCryptoPage() {
  return (
    <EnrichmentToolView
      title="Crypto Detection"
      subtitle="Cryptocurrency protocol ports and contacts with exchanges and mining pools"
      icon={<Coins className="w-7 h-7 text-amber-400" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/forensics/crypto`}
      columns={[
        { key: 'msisdn', label: 'MSISDN', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'timestamp', label: 'Timestamp', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
        { key: 'destination_ip', label: 'Destination IP', render: (v, r) => <span className="font-mono text-amber-300">{v}{r.destination_port ? `:${r.destination_port}` : ''}</span> },
        { key: 'service', label: 'Crypto Protocol / Service', render: (v) => <span className="cyber-badge badge-warning text-[10px]">{v}</span> },
        { key: 'org', label: 'Exchange / Pool Network' },
      ]}
    />
  );
}
