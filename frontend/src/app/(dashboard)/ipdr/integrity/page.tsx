'use client';

import React from 'react';
import { Fingerprint } from 'lucide-react';
import EnrichmentToolView from '@/components/ipdr/EnrichmentToolView';

export default function IPDRIntegrityPage() {
  return (
    <EnrichmentToolView
      title="Evidence Integrity"
      subtitle="Cryptographic MD5, SHA-1, SHA-256, and SHA-512 hashes for every uploaded evidence file"
      icon={<Fingerprint className="w-7 h-7 text-cyber-accent" />}
      endpoint={(id) => `/api/v1/ipdr/cases/${id}/summary`}
      itemsKey="files"
      columns={[
        { key: 'filename', label: 'File', render: (v) => <span className="font-medium text-white">{v}</span> },
        { key: 'operator', label: 'Operator', render: (v) => <span className="uppercase font-mono text-cyber-accent">{v}</span> },
        { key: 'md5', label: 'MD5', render: (v) => <span className="font-mono text-[10px] break-all">{v}</span> },
        { key: 'sha1', label: 'SHA-1', render: (v) => <span className="font-mono text-[10px] break-all">{v}</span> },
        { key: 'sha256', label: 'SHA-256', render: (v) => <span className="font-mono text-[10px] text-cyan-300 break-all">{v}</span> },
        { key: 'sha512', label: 'SHA-512', render: (v) => <span className="font-mono text-[10px] text-cyber-muted">{v ? `${v.slice(0, 24)}...` : '-'}</span> },
      ]}
    />
  );
}
