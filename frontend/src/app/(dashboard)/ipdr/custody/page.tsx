'use client';

import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Plus } from 'lucide-react';
import { getActiveCase } from '@/lib/case-context';
import { formatDateTime } from '@/lib/utils';
import toast from 'react-hot-toast';

export default function IPDRCustodyPage() {
  const [items, setItems] = useState<any[]>([]);
  const [action, setAction] = useState('HANDOVER');
  const [fromPerson, setFromPerson] = useState('');
  const [toPerson, setToPerson] = useState('');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');

  const load = () => {
    const active = getActiveCase();
    fetch(`/api/v1/ipdr/cases/${active.id}/custody`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setItems(d.items || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toPerson.trim()) return;
    const active = getActiveCase();
    const res = await fetch(`/api/v1/ipdr/cases/${active.id}/custody`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        from_person: fromPerson || active.investigator,
        to_person: toPerson,
        purpose,
        notes,
      }),
    });
    if (res.ok) {
      setToPerson('');
      setPurpose('');
      setNotes('');
      toast.success('Custody handover logged');
      load();
    }
  };

  return (
    <div className="space-y-6 animate-in">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-3">
          <ClipboardCheck className="w-7 h-7 text-cyber-accent" />
          Chain of Custody
        </h1>
        <p className="text-sm text-cyber-muted mt-1">
          Immutable log of every evidence handover and custodian transfer
        </p>
      </div>

      <form onSubmit={handleAdd} className="cyber-card-flat grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[10px] text-cyber-muted uppercase mb-1">Action</label>
          <select value={action} onChange={(e) => setAction(e.target.value)} className="cyber-input text-xs">
            <option value="ACQUIRED">ACQUIRED</option>
            <option value="HANDOVER">HANDOVER</option>
            <option value="ANALYZED">ANALYZED</option>
            <option value="SEALED">SEALED</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] text-cyber-muted uppercase mb-1">From</label>
          <input type="text" placeholder="From custodian" value={fromPerson} onChange={(e) => setFromPerson(e.target.value)} className="cyber-input text-xs" />
        </div>
        <div>
          <label className="block text-[10px] text-cyber-muted uppercase mb-1">To</label>
          <input type="text" placeholder="Receiving officer" value={toPerson} onChange={(e) => setToPerson(e.target.value)} className="cyber-input text-xs" />
        </div>
        <div>
          <label className="block text-[10px] text-cyber-muted uppercase mb-1">Purpose</label>
          <input type="text" placeholder="Reason / Lab ref" value={purpose} onChange={(e) => setPurpose(e.target.value)} className="cyber-input text-xs" />
        </div>
        <button type="submit" className="cyber-btn-primary text-xs flex items-center justify-center gap-1.5 h-10">
          <Plus className="w-4 h-4" /> Log Handover
        </button>
      </form>

      <div className="cyber-card-flat overflow-hidden p-0">
        <table className="w-full text-left text-xs">
          <thead className="bg-cyber-surface/70 text-cyber-muted uppercase border-b border-cyber-border">
            <tr>
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">From</th>
              <th className="py-3 px-4">To</th>
              <th className="py-3 px-4">Purpose</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cyber-border/50">
            {items.length === 0 ? (
              <tr><td colSpan={5} className="py-8 text-center text-cyber-muted">No custody handovers logged yet.</td></tr>
            ) : (
              items.map((c) => (
                <tr key={c.id} className="hover:bg-cyber-surface/40">
                  <td className="py-3 px-4 font-mono text-cyber-muted">{formatDateTime(c.timestamp)}</td>
                  <td className="py-3 px-4"><span className="cyber-badge badge-info text-[10px]">{c.action}</span></td>
                  <td className="py-3 px-4 text-cyber-text">{c.from_person || '-'}</td>
                  <td className="py-3 px-4 text-white font-medium">{c.to_person}</td>
                  <td className="py-3 px-4 text-cyber-text-dim">{c.purpose || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
