import React, { useEffect, useState } from 'react';
import { Truck, Boxes, ShoppingCart, AlertOctagon, TrendingUp, Plus, Download } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { apiFetch, downloadExport, hasCapability } from '../api';
import { Badge, Card, Modal, PageHeader, Table, Tabs } from '../components/ui';
import FactoryGlobe3D from '../components/FactoryGlobe3D';

const chartTooltipStyle = {
  backgroundColor: 'rgba(15, 23, 42, 0.94)',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

export default function SupplyChainView({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('pos');
  const [showFc, setShowFc] = useState(false);
  const [fcForm, setFcForm] = useState({ part_number: 'APX-FC4-PWR', period: '2027-01', customer_qty: 460 });

  const load = () => apiFetch('/api/supply-chain').then(setData).catch(console.error);
  useEffect(() => { load(); }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading supply chain visibility…</div>;
  const { suppliers, purchaseOrders, inventory, shipments, forecasts, bomObsolescence } = data;

  async function handleAddForecast(e) {
    e.preventDefault();
    await apiFetch('/api/forecasts', { method: 'POST', body: JSON.stringify(fcForm) });
    setShowFc(false);
    load();
  }

  return (
    <div>
      <PageHeader
        title="Supply Chain & Materials Visibility"
        subtitle="PO & supplier scorecards, global inventory/bins, customs logistics, obsolescence/LTB, and forecast collaboration."
        actions={
          <>
            {hasCapability(user, 'exports:download') && (
              <button onClick={() => downloadExport('/api/export/inventory?format=csv', 'factoryiq-inventory.csv')} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
                <Download className="w-4 h-4" /> Export Inventory
              </button>
            )}
            {hasCapability(user, 'forecast:submit') && (
              <button onClick={() => setShowFc(true)} className="btn-3d-primary inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-1.5 rounded-xl text-white">
                <Plus className="w-4 h-4" /> Submit Forecast
              </button>
            )}
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'pos', label: 'POs & Suppliers', count: purchaseOrders.length, icon: ShoppingCart },
          { id: 'inventory', label: 'Global Inventory', count: inventory.length, icon: Boxes },
          { id: 'logistics', label: 'Shipments & Customs', count: shipments.length, icon: Truck },
          { id: 'obsolescence', label: 'Obsolescence / LTB', count: bomObsolescence.filter((b) => b.lifecycle_status !== 'Active').length, icon: AlertOctagon },
          { id: 'forecast', label: 'Forecast Collaboration', count: forecasts.length, icon: TrendingUp },
        ]}
      />

      <div className="mt-5">
        {tab === 'pos' && (
          <div className="space-y-5">
            <Card title="Purchase Order Tracking" subtitle="Incoming inspection status, ETAs, and exceptions">
              <Table
                columns={[
                  { key: 'po_number', label: 'PO #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.po_number}</span> },
                  { key: 'supplier_name', label: 'Supplier', render: (r) => <span className="text-white font-medium">{r.supplier_name}</span> },
                  { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs">{r.part_number}</span> },
                  { key: 'qty', label: 'Qty' },
                  { key: 'eta_date', label: 'ETA' },
                  { key: 'incoming_inspection', label: 'IQC Status' },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
                rows={purchaseOrders}
              />
            </Card>

            <Card title="Supplier Scorecards" subtitle="On-time delivery %, quality DPPM, lead time & risk tier">
              <Table
                columns={[
                  { key: 'name', label: 'Supplier', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
                  { key: 'category', label: 'Category' },
                  { key: 'region', label: 'Region' },
                  { key: 'otd_pct', label: 'OTD %', render: (r) => <span className={r.otd_pct < 85 ? 'text-rose-400 font-semibold' : 'font-semibold text-emerald-400'}>{r.otd_pct}%</span> },
                  { key: 'quality_ppm', label: 'Quality (PPM)' },
                  { key: 'avg_lead_days', label: 'Lead Time', render: (r) => `${r.avg_lead_days}d` },
                  { key: 'score', label: 'Score', render: (r) => <b className="text-white">{r.score}</b> },
                  { key: 'risk_level', label: 'Risk', render: (r) => <Badge>{r.risk_level}</Badge> },
                ]}
                rows={suppliers}
              />
            </Card>
          </div>
        )}

        {tab === 'inventory' && (
          <Card title="Global Inventory & Bin Drill-Down" subtitle="Allocated vs available, consignment stock, and min/max thresholds">
            <Table
              columns={[
                { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.part_number}</span> },
                { key: 'description', label: 'Description', render: (r) => <span className="text-white">{r.description}</span> },
                { key: 'site_name', label: 'Site' },
                { key: 'location_bin', label: 'Bin', render: (r) => <span className="font-mono text-xs bg-slate-800 text-slate-200 px-2 py-0.5 rounded-md border border-white/10">{r.location_bin}</span> },
                { key: 'global_stock', label: 'Global' },
                { key: 'allocated_qty', label: 'Allocated' },
                { key: 'available_qty', label: 'Available', render: (r) => <span className={r.available_qty < r.min_threshold ? 'text-rose-400 font-bold' : 'text-emerald-400 font-semibold'}>{r.available_qty}</span> },
                { key: 'consignment_qty', label: 'Consign.' },
                { key: 'thresholds', label: 'Min / Max', render: (r) => `${r.min_threshold} / ${r.max_threshold}` },
                { key: 'lifecycle_status', label: 'Lifecycle', render: (r) => <Badge>{r.lifecycle_status}</Badge> },
              ]}
              rows={inventory}
            />
          </Card>
        )}

        {tab === 'logistics' && (
          <div className="grid lg:grid-cols-3 gap-5">
            <div className="lg:col-span-1">
              <FactoryGlobe3D shipments={shipments} height={290} />
            </div>
            <Card title="Logistics & Customs Milestones" subtitle="Real-time shipment tracking, exception alerts, and ETAs" className="lg:col-span-2">
              <Table
                columns={[
                  { key: 'shipment_number', label: 'Shipment #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.shipment_number}</span> },
                  { key: 'route', label: 'Route', render: (r) => `${r.origin_site} → ${r.destination}` },
                  { key: 'carrier', label: 'Carrier' },
                  { key: 'tracking_number', label: 'Tracking #', render: (r) => <span className="font-mono text-xs">{r.tracking_number}</span> },
                  { key: 'customs_milestone', label: 'Customs' },
                  { key: 'eta_date', label: 'ETA' },
                  { key: 'exception_alert', label: 'Exception', render: (r) => r.exception_alert ? <span className="text-xs text-rose-300 font-medium">{r.exception_alert}</span> : <span className="text-xs text-slate-500">Clear</span> },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
                rows={shipments}
              />
            </Card>
          </div>
        )}

        {tab === 'obsolescence' && (
          <Card title="Component Lifecycle & Obsolescence Risk" subtitle="Active / NRND / EOL parts, alternates, and redesign coordination">
            <Table
              columns={[
                { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs font-semibold text-white">{r.part_number}</span> },
                { key: 'description', label: 'Description' },
                { key: 'lifecycle_status', label: 'Lifecycle', render: (r) => <Badge>{r.lifecycle_status}</Badge> },
                { key: 'stock_qty', label: 'On Hand / Req', render: (r) => `${r.stock_qty} / ${r.required_qty}` },
                { key: 'alternate_part', label: 'Qualified Alternate', render: (r) => <span className="font-mono text-xs text-cyan-300">{r.alternate_part}</span> },
                { key: 'supplier_name', label: 'Supplier' },
              ]}
              rows={bomObsolescence}
            />
          </Card>
        )}

        {tab === 'forecast' && (
          <div className="space-y-5">
            <Card title="Forecast vs MRP & Capacity Commitment" subtitle="Collaborative demand alignment across periods">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={forecasts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                    <Bar dataKey="customer_qty" name="Customer Forecast" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="mrp_qty" name="MRP Output" fill="#818cf8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="capacity_commit" name="Capacity Commit" fill="#34d399" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Forecast Table">
              <Table
                columns={[
                  { key: 'period', label: 'Period', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.period}</span> },
                  { key: 'part_number', label: 'Part #' },
                  { key: 'customer_qty', label: 'Customer Qty' },
                  { key: 'mrp_qty', label: 'MRP Qty' },
                  { key: 'capacity_commit', label: 'Capacity Commit' },
                  { key: 'actual_qty', label: 'Actual' },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
                rows={forecasts}
              />
            </Card>
          </div>
        )}
      </div>

      <Modal open={showFc} onClose={() => setShowFc(false)} title="Submit Customer Forecast">
        <form onSubmit={handleAddForecast} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-300">Part / Assembly</label>
            <input required value={fcForm.part_number} onChange={(e) => setFcForm({ ...fcForm, part_number: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Period (YYYY-MM)</label>
              <input required value={fcForm.period} onChange={(e) => setFcForm({ ...fcForm, period: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Forecast Qty</label>
              <input type="number" required min="1" value={fcForm.customer_qty} onChange={(e) => setFcForm({ ...fcForm, customer_qty: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowFc(false)} className="btn-3d-ghost px-4 py-2 text-sm rounded-xl">Cancel</button>
            <button type="submit" className="btn-3d-primary px-4 py-2 text-sm text-white rounded-xl">Submit Forecast</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
