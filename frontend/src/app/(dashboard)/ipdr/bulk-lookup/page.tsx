'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRBulkLookupPage() {
  return (
    <EnrichmentToolView
      title="Bulk IP Lookup"
      subtitle="Offline GeoIP & ASN lookup (country, city, ISP, organization) feeding Timeline & Geo Intelligence"
      icon={<Globe className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/enrich/bulk-ip`}
      method="POST"
      actionLabel="Run Bulk Lookup"
      columns={[
        { key: 'ip', label: 'IP Address', render: (v) => <span className="font-mono text-white">{v}</span> },
        { key: 'country', label: 'Country' },
        { key: 'city', label: 'City' },
        { key: 'isp', label: 'ISP' },
        { key: 'org', label: 'Organization' },
        { key: 'asn', label: 'ASN', render: (v) => <span className="font-mono text-cyber-accent">{v}</span> },
      ]}
    />
  );
}
