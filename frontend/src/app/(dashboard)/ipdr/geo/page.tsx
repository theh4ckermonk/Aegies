'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Map, Loader2 } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';

const GeoMap = dynamic(() => import('@/components/analysis/GeoMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[520px] bg-cyber-bg rounded-xl border border-cyber-border flex items-center justify-center animate-pulse">
      <Map className="w-14 h-14 text-cyber-muted/30" />
    </div>
  ),
});

export default function IPDRGeoPage() {
  const [markers, setMarkers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const active = getActiveCase();
    fetch(`/api/v1/ipdr/cases/${active.id}/geo`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { markers: [] }))
      .then((d) => setMarkers(d.markers || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <Map className="w-7 h-7 text-cyber-accent" />
          Geo Intelligence
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Map of cell towers and enriched call/traffic destinations ({markers.length} plotted points)
        </p>
      </div>

      <div className="cyber-card-flat overflow-hidden p-0">
        {loading ? (
          <div className="flex items-center justify-center h-[520px]">
            <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
          </div>
        ) : (
          <GeoMap markers={markers} />
        )}
      </div>
    </div>
  );
}
