'use client';

import React from 'react';
import { Cloud } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRCDNPage() {
  return (
    <EnrichmentToolView
      title="CDN Analysis"
      subtitle="Identifies Google, Meta, Cloudflare, Akamai, AWS & Fastly CDN servers so edges aren't mistaken for origins"
      icon={<Cloud className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/enrich/cdn`}
      method="POST"
      actionLabel="Run CDN Analysis"
      itemsKey="cdn_ips"
      columns={[
        { key: 'ip', label: 'IP Address', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'cdn_provider', label: 'CDN Provider', render: (v) => <span className="cyber-badge badge-info text-[10px]">{v}</span> },
        { key: 'org', label: 'Organization' },
        { key: 'asn', label: 'ASN', render: (v) => <span className="font-mono text-cyber-accent">{v}</span> },
      ]}
    />
  );
}
