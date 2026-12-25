'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GitBranch, Loader2 } from 'lucide-react';
import cytoscape from 'cytoscape';
import { getActiveCase } from '@/lib/case-context';

export default function IPDRNetworkGraphPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [graphData, setGraphData] = useState<any>(null);
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const active = getActiveCase();
    fetch(`/api/v1/ipdr/cases/${active.id}/network-graph`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setGraphData(d))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!containerRef.current || !graphData?.nodes?.length) return;

    const elements = [
      ...graphData.nodes.map((n: any) => ({ data: n })),
      ...graphData.edges.map((e: any) => ({ data: e })),
    ];

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            label: 'data(label)',
            color: '#e2e8f0',
            'font-size': '10px',
            'text-valign': 'bottom',
            'text-margin-y': 4,
            'background-color': '#06b6d4',
            width: 26,
            height: 26,
          },
        },
        { selector: 'node[type="msisdn"]', style: { 'background-color': '#10b981', width: 32, height: 32 } },
        { selector: 'node[type="b_party"]', style: { 'background-color': '#f59e0b' } },
        { selector: 'node[type="app"]', style: { 'background-color': '#a855f7' } },
        { selector: 'node[type="ip"]', style: { 'background-color': '#06b6d4' } },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': '#334155',
            'target-arrow-color': '#334155',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
            label: 'data(label)',
            'font-size': '8px',
            color: '#94a3b8',
          },
        },
      ],
      layout: { name: 'cose', animate: false },
    });

    cy.on('tap', 'node', (evt) => {
      setSelectedNode(evt.target.data());
    });

    return () => cy.destroy();
  }, [graphData]);

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <GitBranch className="w-7 h-7 text-cyber-accent" />
          Network Graph
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Interactive link graph connecting MSISDNs, apps, IPs, and B-parties (click any node to inspect)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 cyber-card-flat p-0 overflow-hidden h-[540px] relative">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-7 h-7 text-cyber-accent animate-spin" />
            </div>
          ) : !graphData?.nodes?.length ? (
            <div className="flex items-center justify-center h-full text-sm text-cyber-muted">
              No graph nodes available. Load IPDR/CDR files into the active case first.
            </div>
          ) : (
            <div ref={containerRef} className="w-full h-full bg-cyber-bg" />
          )}
        </div>

        <div className="cyber-card-flat space-y-4">
          <h2 className="text-sm font-semibold text-white">Node Inspector</h2>
          {selectedNode ? (
            <div className="space-y-2 text-xs">
              <p><span className="text-cyber-muted">Label:</span> <span className="font-mono text-white">{selectedNode.label}</span></p>
              <p><span className="text-cyber-muted">Type:</span> <span className="uppercase text-cyber-accent font-mono">{selectedNode.type}</span></p>
              <p><span className="text-cyber-muted">ID:</span> <span className="font-mono text-cyber-text-dim break-all">{selectedNode.id}</span></p>
            </div>
          ) : (
            <p className="text-xs text-cyber-muted">Click a node in the graph to view its details.</p>
          )}
          <div className="border-t border-cyber-border pt-3 space-y-1.5 text-[11px] text-cyber-muted">
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> MSISDN</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> App / Service</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> Destination IP</div>
            <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> B-Party</div>
          </div>
        </div>
      </div>
    </div>
  );
}
