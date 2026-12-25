'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert, Loader2, Globe } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';

export default function IPDRIntelligencePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const active = getActiveCase();
    fetch(`/api/v1/ipdr/cases/${active.id}/intelligence`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
      </div>
    );
  }

  const risk = data?.risk_summary || {};
  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <ShieldAlert className="w-7 h-7 text-cyber-accent" />
          Intelligence Center
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Overall threat and behavior summary of the case ({data?.unique_destination_ips || 0} unique destination IPs)
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Tor Relay Hits</p>
          <p className="text-2xl font-bold text-red-400 mt-1">{risk.tor_hits || 0}</p>
        </div>
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">VPN / Proxy Hits</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{risk.vpn_proxy_hits || 0}</p>
        </div>
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Crypto Contacts</p>
          <p className="text-2xl font-bold text-purple-400 mt-1">{risk.crypto_hits || 0}</p>
        </div>
        <div className="cyber-card-flat">
          <p className="text-[10px] text-cyber-muted uppercase">Banking Sessions</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{risk.banking_hits || 0}</p>
        </div>
      </div>

      <div className="cyber-card-flat overflow-hidden p-0">
        <div className="px-5 py-4 border-b border-cyber-border flex items-center gap-2">
          <Globe className="w-4 h-4 text-cyber-accent" />
          <h2 className="text-sm font-semibold text-white">Most Contacted Destination IPs</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-cyber-surface/70 text-cyber-muted uppercase border-b border-cyber-border">
              <tr>
                <th className="py-3 px-4">IP Address</th>
                <th className="py-3 px-4">Hits</th>
                <th className="py-3 px-4">Country</th>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">ASN</th>
                <th className="py-3 px-4">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cyber-border/50">
              {(data?.top_ips || []).map((row: any) => (
                <tr key={row.ip} className="hover:bg-cyber-surface/40">
                  <td className="py-3 px-4 font-mono text-white">{row.ip}</td>
                  <td className="py-3 px-4 font-mono text-cyber-accent">{row.hits}</td>
                  <td className="py-3 px-4 text-cyber-text">{row.country || '-'}</td>
                  <td className="py-3 px-4 text-cyber-text-dim">{row.org || '-'}</td>
                  <td className="py-3 px-4 font-mono text-cyber-muted">{row.asn || '-'}</td>
                  <td className="py-3 px-4 flex gap-1.5">
                    {row.is_tor && <span className="cyber-badge badge-danger text-[10px]">TOR</span>}
                    {row.is_vpn && <span className="cyber-badge badge-warning text-[10px]">VPN</span>}
                    {row.cdn_provider && <span className="cyber-badge badge-info text-[10px]">CDN: {row.cdn_provider}</span>}
                  </td>
                </tr>
              ))}
              {(!data?.top_ips || data.top_ips.length === 0) && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-cyber-muted">
                    No destination IPs in this case yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
