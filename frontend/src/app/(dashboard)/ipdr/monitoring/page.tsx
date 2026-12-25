'use client';

import React from 'react';
import { BellRing } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';
import { formatDateTime } from '@/lib/utils';

export default function IPDRMonitoringPage() {
  return (
    <EnrichmentToolView
      title="Monitoring"
      subtitle="Automated alerts raised by the IPDR/CDR analysis engine"
      icon={<BellRing className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/monitoring`}
      itemsKey="alerts"
      columns={[
        {
          key: 'severity',
          label: 'Severity',
          render: (v) => (
            <span className={`cyber-badge text-[10px] ${v === 'critical' ? 'badge-danger' : v === 'high' ? 'badge-warning' : 'badge-info'}`}>
              {v}
            </span>
          ),
        },
        { key: 'rule', label: 'Rule', render: (v) => <span className="font-mono text-cyber-accent">{v}</span> },
        { key: 'entity', label: 'Subscriber', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'detail', label: 'Alert Detail' },
        { key: 'timestamp', label: 'Timestamp', render: (v) => <span className="font-mono text-cyber-muted">{formatDateTime(v)}</span> },
      ]}
    />
  );
}
