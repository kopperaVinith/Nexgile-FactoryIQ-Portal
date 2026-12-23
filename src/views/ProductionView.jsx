import React, { useEffect, useState } from 'react';
import { Factory, Eye, Gauge, Activity } from 'lucide-react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { apiFetch, hasCapability } from '../api';
import { Badge, Card, KpiCard, PageHeader, Table } from '../components/ui';

const chartTooltipStyle = {
  backgroundColor: 'rgba(15, 23, 42, 0.94)',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

export default function ProductionView({ user }) {
  const [data, setData] = useState(null);
  const [siteFilter, setSiteFilter] = useState('');
  const canDeep = hasCapability(user, 'production:deep_view');
  const [viewMode, setViewMode] = useState(canDeep ? 'deep' : 'summary');

  useEffect(() => {
    apiFetch('/api/production').then(setData).catch(console.error);
  }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading production visibility…</div>;

  const lines = siteFilter ? data.lines.filter((l) => l.site_id === siteFilter) : data.lines;
  const defects = siteFilter ? data.defects.filter((d) => d.site_id === siteFilter) : data.defects;
  const avgOee = lines.length ? (lines.reduce((s, l) => s + l.oee_pct, 0) / lines.length).toFixed(1) : 0;
  const avgYield = lines.length ? (lines.reduce((s, l) => s + l.yield_pct, 0) / lines.length).toFixed(1) : 0;
  const totalWip = lines.reduce((s, l) => s + l.wip_units, 0);

  return (
    <div>
      <PageHeader
        title="Production Visibility (Multi-Site)"
        subtitle="Real-time lines, WIP, output vs plan, yield, AOI/X-ray defect Pareto, capacity & site transfers."
        actions={
          <>
            <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} className="text-sm border rounded-xl px-3 py-1.5">
              <option value="">All Sites</option>
              {data.sites.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {canDeep && (
              <div className="inline-flex rounded-xl border border-white/15 bg-slate-900/80 p-1">
                <button onClick={() => setViewMode('summary')} className={`px-3 py-1 rounded-lg text-xs font-medium ${viewMode === 'summary' ? 'nav-pill-3d text-white' : 'text-slate-400'}`}>Customer Summary</button>
                <button onClick={() => setViewMode('deep')} className={`px-3 py-1 rounded-lg text-xs font-medium ${viewMode === 'deep' ? 'nav-pill-3d text-white' : 'text-slate-400'}`}>Internal Deep View</button>
              </div>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Active Lines" value={lines.length} sub="Across filtered sites" icon={Factory} accent="blue" />
        <KpiCard label="Total WIP" value={totalWip} sub="Units on shop floor" icon={Activity} accent="indigo" />
        <KpiCard label="Average Yield" value={`${avgYield}%`} sub="First-pass inspection" icon={Eye} accent="emerald" />
        <KpiCard label="Average OEE" value={`${avgOee}%`} sub="Overall equipment eff." icon={Gauge} accent="amber" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5 mb-6">
        <Card title="Quality-in-Line Defect Pareto" subtitle="AOI / X-Ray / Visual top defect modes & cumulative %">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={defects}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="defect_mode" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} unit="%" axisLine={false} />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Bar yAxisId="left" dataKey="count" name="Defect Count" fill="#fb7185" radius={[8, 8, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cumulative_pct" name="Cumulative %" stroke="#38bdf8" strokeWidth={2.5} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Site & Line Capacity Utilization" subtitle="Capacity load, changeovers, and inter-site transfer status">
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {lines.map((l) => (
              <div key={l.id} className="p-3.5 rounded-xl bg-slate-900/65 border border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-semibold text-white">{l.name}</span>
                    <span className="text-xs text-slate-400 ml-2">{l.site_name}</span>
                  </div>
                  <Badge>{l.status}</Badge>
                </div>
                <div className="mt-2.5 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div className={`bar-animate-3d h-full rounded-full ${l.capacity_pct >= 90 ? 'bg-gradient-to-r from-rose-500 to-pink-400' : l.capacity_pct >= 80 ? 'bg-gradient-to-r from-amber-500 to-yellow-400' : 'bg-gradient-to-r from-emerald-500 to-cyan-400'}`} style={{ width: `${l.capacity_pct}%` }} />
                </div>
                <div className="mt-1.5 flex flex-wrap justify-between text-[11px] text-slate-400 gap-2">
                  <span>Capacity: <b className="text-white">{l.capacity_pct}%</b> · Changeover: {l.changeover_hrs}h</span>
                  <span>Transfer: {l.transfer_status}</span>
                </div>
                {viewMode === 'deep' && l.constraint_note && (
                  <div className="text-[11px] text-rose-300 mt-1 font-medium">Constraint: {l.constraint_note}</div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card title="Line Assignments & Performance" subtitle={viewMode === 'deep' ? 'Full internal MES telemetry view' : 'Customer-facing production summary'}>
        <Table
          columns={[
            { key: 'name', label: 'Line', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
            { key: 'site_name', label: 'Site' },
            { key: 'active_project', label: 'Active Project', render: (r) => <span className="font-mono text-xs text-cyan-300">{r.active_project}</span> },
            { key: 'wip_units', label: 'WIP' },
            { key: 'yield_pct', label: 'Yield %', render: (r) => <span className="font-semibold text-emerald-400">{r.yield_pct}%</span> },
            ...(viewMode === 'deep' ? [
              { key: 'oee_pct', label: 'OEE %', render: (r) => `${r.oee_pct}%` },
              { key: 'technology', label: 'Process Tech' },
            ] : []),
            { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
          ]}
          rows={lines}
        />
      </Card>
    </div>
  );
}
