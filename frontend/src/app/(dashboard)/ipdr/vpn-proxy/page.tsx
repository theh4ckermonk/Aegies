'use client';

import React from 'react';
import { Shield } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRVpnProxyPage() {
  return (
    <EnrichmentToolView
      title="VPN & Proxy"
      subtitle="Offline check of every destination IP for VPN, proxy, Tor, and datacenter networks"
      icon={<Shield className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/vpn-proxy`}
      columns={[
        { key: 'msisdn', label: 'MSISDN', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'timestamp', label: 'Timestamp', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
        { key: 'destination_ip', label: 'Destination IP', render: (v, r) => <span className="font-mono text-amber-300">{v}{r.destination_port ? `:${r.destination_port}` : ''}</span> },
        {
          key: 'flags',
          label: 'Flags',
          render: (flags: string[]) => (
            <div className="flex gap-1">
              {(flags || []).map((f) => <span key={f} className="cyber-badge badge-danger text-[10px]">{f}</span>)}
            </div>
          ),
        },
        { key: 'org', label: 'Network / Provider' },
        { key: 'country', label: 'Country' },
      ]}
    />
  );
}
