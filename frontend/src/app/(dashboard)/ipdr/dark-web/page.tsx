'use client';

import React from 'react';
import { Skull } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRDarkWebPage() {
  return (
    <EnrichmentToolView
      title="Dark Web Threats"
      subtitle="Contacts with Tor relays checked against relays listed in the month of each session"
      icon={<Skull className="w-7 h-7 text-red-400" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/forensics/dark-web`}
      columns={[
        { key: 'msisdn', label: 'MSISDN', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'timestamp', label: 'Session Time', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
        { key: 'destination_ip', label: 'Tor Relay IP', render: (v, r) => <span className="font-mono text-red-400">{v}{r.destination_port ? `:${r.destination_port}` : ''}</span> },
        { key: 'nickname', label: 'Relay Nickname', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'role', label: 'Role', render: (v) => <span className="cyber-badge badge-danger text-[10px]">{v}</span> },
        { key: 'session_month', label: 'Checked Month', render: (v) => <span className="font-mono">{v || '-'}</span> },
        { key: 'verified_in_month', label: 'Active in Month', render: (v) => <span className={`cyber-badge text-[10px] ${v ? 'badge-danger' : 'badge-warning'}`}>{v ? 'Confirmed' : 'Adjacent'}</span> },
      ]}
    />
  );
}
