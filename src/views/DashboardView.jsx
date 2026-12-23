import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, FolderKanban, Gauge, Package,
  ShieldAlert, TrendingUp, SlidersHorizontal, ArrowUpRight, Truck, FileText
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, Cell
} from 'recharts';
import { apiFetch } from '../api';
import { Badge, Card, HealthDot, KpiCard, PageHeader, Table } from '../components/ui';
import DigitalTwin3D from '../components/DigitalTwin3D';
import FactoryGlobe3D from '../components/FactoryGlobe3D';

const chartTooltipStyle = {
  backgroundColor: 'rgba(15, 23, 42, 0.94)',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

export default function DashboardView({ user, onNavigate }) {
  const [data, setData] = useState(null);
  const [accountFilter, setAccountFilter] = useState('');
  const [showWidgetConfig, setShowWidgetConfig] = useState(false);
  const [widgets, setWidgets] = useState({
    twin3d: true,
    globe3d: true,
    trends: true,
    health: true,
    insights: true,
    sites: true,
    shipments: true,
    docs: true,
  });

  useEffect(() => {
    const qs = accountFilter ? `?customer_account_id=${accountFilter}` : '';
    apiFetch(`/api/dashboard${qs}`).then(setData).catch(console.error);
  }, [accountFilter]);

  if (!data) {
    return <div className="p-8 text-sm text-slate-400">Loading 3D executive control tower…</div>;
  }

  const { kpis, healthBreakdown, predictiveInsights, trendSeries, sites, recentPrograms, recentShipments, recentDocs, customerAccounts } = data;
  const healthData = [
    { name: 'Green', value: healthBreakdown.Green, color: '#10b981' },
    { name: 'Yellow', value: healthBreakdown.Yellow, color: '#f59e0b' },
    { name: 'Red', value: healthBreakdown.Red, color: '#f43f5e' },
  ];

  return (
    <div>
      <PageHeader
        title={user.user_type === 'customer' ? `${user.customer_name} Control Tower` : 'Executive & Program Control Tower'}
        subtitle={
          user.user_type === 'customer'
            ? 'Customer-scoped 3D telemetry of your programs, quality trends, shipments, and release documents.'
            : 'Cross-customer portfolio health, OTD, quality, capacity utilization, and predictive risk flags.'
        }
        actions={
          <>
            {user.user_type === 'internal' && (
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
                className="text-sm border rounded-xl px-3 py-1.5"
              >
                <option value="">All Customer Accounts</option>
                {customerAccounts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => setShowWidgetConfig((v) => !v)}
              className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl"
            >
              <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
              Widgets
            </button>
          </>
        }
      />

      {showWidgetConfig && (
        <div className="mb-5 p-4 glass-3d rounded-2xl flex flex-wrap gap-4 items-center">
          <span className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">Configure Widgets:</span>
          {Object.keys(widgets).map((k) => (
            <label key={k} className="inline-flex items-center gap-2 text-sm text-slate-200 cursor-pointer capitalize">
              <input
                type="checkbox"
                checked={widgets[k]}
                onChange={() => setWidgets((w) => ({ ...w, [k]: !w[k] }))}
                className="rounded border-slate-600 text-blue-500 focus:ring-blue-500"
              />
              {k}
            </label>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 mb-6 stage-3d">
        <KpiCard label="Active Programs" value={kpis.programsCount} sub={`${kpis.projectsCount} projects`} icon={FolderKanban} accent="blue" />
        <KpiCard label="On-Time Delivery" value={`${kpis.onTimeDeliveryPct}%`} sub="Target: ≥ 95%" icon={TrendingUp} accent={kpis.onTimeDeliveryPct >= 93 ? 'emerald' : 'amber'} />
        <KpiCard label="First-Pass Yield" value={`${kpis.avgYieldPct}%`} sub="Across active WOs" icon={CheckCircle2} accent="emerald" />
        <KpiCard label="Open NCR / CAPA" value={kpis.openNcrs} sub={`${kpis.expiringCerts} certs renewing`} icon={ShieldAlert} accent={kpis.openNcrs > 2 ? 'rose' : 'amber'} />
        <KpiCard label="Capacity Util." value={`${kpis.capacityUtilPct}%`} sub="3 global sites" icon={Gauge} accent="indigo" />
        <KpiCard label="RMAs / Pending ECOs" value={`${kpis.activeRmas} / ${kpis.pendingEcos}`} sub={`${kpis.docsCount} docs`} icon={Package} accent="slate" />
      </div>

      {/* 3D Interactive Command Deck: Hardware Digital Twin + Global Network Globe */}
      {(widgets.twin3d || widgets.globe3d) && (
        <div className="grid lg:grid-cols-5 gap-5 mb-6">
          {widgets.twin3d && (
            <div className={widgets.globe3d ? 'lg:col-span-3' : 'lg:col-span-5'}>
              <DigitalTwin3D title="3D Product Digital Twin (Interactive BOM)" height={280} />
            </div>
          )}
          {widgets.globe3d && (
            <div className={widgets.twin3d ? 'lg:col-span-2' : 'lg:col-span-5'}>
              <FactoryGlobe3D sites={sites} shipments={recentShipments} height={280} />
            </div>
          )}
        </div>
      )}

      {/* Performance Charts */}
      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        {widgets.trends && (
          <Card title="Performance Trends (6 Months)" subtitle="On-time delivery, yield %, and capacity utilization" className="lg:col-span-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries}>
                  <defs>
                    <linearGradient id="otdGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} />
                  <YAxis domain={[65, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Area type="monotone" dataKey="otd" name="OTD %" stroke="#38bdf8" fill="url(#otdGrad)" strokeWidth={2.5} />
                  <Area type="monotone" dataKey="yield" name="Yield %" stroke="#34d399" fill="none" strokeWidth={2} />
                  <Area type="monotone" dataKey="capacity" name="Capacity %" stroke="#818cf8" fill="none" strokeWidth={2} strokeDasharray="4 4" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {widgets.health && (
          <Card title="Portfolio Health" subtitle="Projects by RAG status">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={healthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Bar dataKey="value" name="Projects" radius={[8, 8, 0, 0]}>
                    {healthData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {/* Predictive Insights & Programs */}
      <div className="grid lg:grid-cols-3 gap-5 mb-6">
        {widgets.insights && (
          <Card
            title="Predictive Risk Insights"
            subtitle="Delivery, quality, supply & expiry flags"
            action={<span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300"><AlertTriangle className="w-3.5 h-3.5" />{predictiveInsights.length} active</span>}
          >
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {predictiveInsights.length === 0 ? (
                <div className="text-sm text-slate-500 py-6 text-center">No risk flags detected.</div>
              ) : (
                predictiveInsights.map((ins) => (
                  <div key={ins.id} className={`p-3 rounded-xl border ${ins.severity === 'critical' ? 'bg-rose-500/10 border-rose-400/25' : 'bg-amber-500/10 border-amber-400/25'}`}>
                    <Badge tone={ins.severity === 'critical' ? 'rose' : 'amber'}>{ins.category}</Badge>
                    <div className="text-sm font-semibold text-white mt-1.5">{ins.title}</div>
                    <div className="text-xs text-slate-300 mt-0.5">{ins.detail}</div>
                    <div className="text-[11px] font-medium text-cyan-300/80 mt-1.5">Action: {ins.action}</div>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}

        <Card
          title="Program Portfolio Summary"
          subtitle="Active programs and current phase"
          className="lg:col-span-2"
          action={
            <button onClick={() => onNavigate('programs')} className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1">
              Open Module <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          }
        >
          <Table
            columns={[
              { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.code}</span> },
              { key: 'name', label: 'Program', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
              { key: 'phase', label: 'Phase', render: (r) => <Badge tone="blue">{r.phase}</Badge> },
              { key: 'health', label: 'Health', render: (r) => <HealthDot health={r.health} /> },
              { key: 'on_time_pct', label: 'OTD', render: (r) => <span className="font-semibold text-white">{r.on_time_pct}%</span> },
              { key: 'owner', label: 'Owner' },
            ]}
            rows={recentPrograms}
          />
        </Card>
      </div>

      {/* Sites / Shipments / Docs */}
      <div className="grid lg:grid-cols-3 gap-5">
        {widgets.sites && (
          <Card title="Global Site Utilization" subtitle="Multi-site 3D load capacity">
            <div className="space-y-3">
              {sites.map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl bg-slate-900/60 border border-white/10">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-white">{s.name}</div>
                    <Badge>{s.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{s.country} · {s.certifications}</div>
                  <div className="mt-2.5 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`bar-animate-3d h-full rounded-full ${s.utilization_pct >= 90 ? 'bg-gradient-to-r from-rose-500 to-pink-400' : s.utilization_pct >= 80 ? 'bg-gradient-to-r from-amber-500 to-yellow-400' : 'bg-gradient-to-r from-emerald-500 to-cyan-400'}`}
                      style={{ width: `${s.utilization_pct}%` }}
                    />
                  </div>
                  <div className="text-right text-[11px] font-semibold text-slate-300 mt-1">{s.utilization_pct}% utilized</div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {widgets.shipments && (
          <Card
            title="Active Shipments"
            subtitle="Customs & carrier tracking"
            action={<Truck className="w-4 h-4 text-cyan-400" />}
          >
            <div className="space-y-2.5">
              {recentShipments.map((sh) => (
                <div key={sh.id} className="p-3 rounded-xl bg-slate-900/55 border border-white/10 hover:border-blue-400/30 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-cyan-300">{sh.shipment_number}</span>
                    <Badge>{sh.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-200 mt-1">{sh.origin_site} → {sh.destination}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{sh.carrier} · ETA {sh.eta_date}</div>
                  {sh.exception_alert && <div className="text-[11px] text-rose-300 font-medium mt-1">⚠ {sh.exception_alert}</div>}
                </div>
              ))}
            </div>
          </Card>
        )}

        {widgets.docs && (
          <Card
            title="Key Release Documents"
            subtitle="FAI/PPAP, specs & compliance packs"
            action={<FileText className="w-4 h-4 text-cyan-400" />}
          >
            <div className="space-y-2.5">
              {recentDocs.map((d) => (
                <div key={d.id} className="p-3 rounded-xl bg-slate-900/55 border border-white/10 hover:border-blue-400/30 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-300">{d.doc_number}</span>
                    <Badge>{d.status}</Badge>
                  </div>
                  <div className="text-xs font-semibold text-white mt-1">{d.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{d.category} · {d.revision} · {d.file_type}</div>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
