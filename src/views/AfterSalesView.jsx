import React, { useEffect, useState } from 'react';
import { Wrench, Plus, RotateCcw, Shield, Package, AlertTriangle, ShoppingBag, Download } from 'lucide-react';
import { apiFetch, downloadExport, hasCapability } from '../api';
import { Badge, Card, Modal, PageHeader, Table, Tabs } from '../components/ui';

export default function AfterSalesView({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('rmas');
  const [showRma, setShowRma] = useState(false);
  const [rmaForm, setRmaForm] = useState({ part_number: 'APX-FC4-PWR', serial_number: '', qty: 1, reason_code: 'No Power Output', description: '' });

  const load = () => apiFetch('/api/after-sales').then(setData).catch(console.error);
  useEffect(() => { load(); }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading after-sales service…</div>;
  const { rmas, repairCases, warrantyClaims, spareParts, sparePartOrders, eolNotices } = data;

  async function handleCreateRma(e) {
    e.preventDefault();
    await apiFetch('/api/rmas', { method: 'POST', body: JSON.stringify(rmaForm) });
    setShowRma(false);
    setRmaForm({ part_number: 'APX-FC4-PWR', serial_number: '', qty: 1, reason_code: 'No Power Output', description: '' });
    load();
  }

  async function handleOrderSpare(partNumber) {
    await apiFetch('/api/spare-part-orders', { method: 'POST', body: JSON.stringify({ part_number: partNumber, qty: 1 }) });
    load();
  }

  async function handleApproveQuote(rc) {
    await apiFetch(`/api/repair-cases/${rc.id}`, { method: 'PATCH', body: JSON.stringify({ quote_status: 'Approved', status: 'In Repair' }) });
    load();
  }

  return (
    <div>
      <PageHeader
        title="After-Sales Service"
        subtitle="RMA self-service intake, repair diagnostics & quote approvals, warranty claims, spare parts & EOL support."
        actions={
          <>
            {hasCapability(user, 'exports:download') && (
              <button onClick={() => downloadExport('/api/export/rmas?format=csv', 'factoryiq-rmas.csv')} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
                <Download className="w-4 h-4" /> Export RMAs
              </button>
            )}
            {hasCapability(user, 'rma:create') && (
              <button onClick={() => setShowRma(true)} className="btn-3d-primary inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-1.5 rounded-xl text-white">
                <Plus className="w-4 h-4" /> New RMA Request
              </button>
            )}
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'rmas', label: 'RMA Intake', count: rmas.length, icon: RotateCcw },
          { id: 'repairs', label: 'Repair Cases', count: repairCases.length, icon: Wrench },
          { id: 'warranty', label: 'Warranty Claims', count: warrantyClaims.length, icon: Shield },
          { id: 'spares', label: 'Spare Parts', count: spareParts.length, icon: Package },
          { id: 'eol', label: 'EOL Support', count: eolNotices.length, icon: AlertTriangle },
        ]}
      />

      <div className="mt-5">
        {tab === 'rmas' && (
          <Card title="RMA Requests & Triage" subtitle="Self-service intake, reason codes, shipping labels & tracking">
            <Table
              columns={[
                { key: 'rma_number', label: 'RMA #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.rma_number}</span> },
                { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs text-white">{r.part_number}</span> },
                { key: 'serial_number', label: 'Serial #' },
                { key: 'qty', label: 'Qty' },
                { key: 'reason_code', label: 'Reason' },
                { key: 'tracking_number', label: 'Tracking', render: (r) => <span className="font-mono text-xs">{r.tracking_number}</span> },
                { key: 'triage_status', label: 'Status', render: (r) => <Badge>{r.triage_status}</Badge> },
                { key: 'created_at', label: 'Created' },
              ]}
              rows={rmas}
            />
          </Card>
        )}

        {tab === 'repairs' && (
          <Card title="Repair Visibility & Quote Approvals" subtitle="Diagnostics, repair action logs, final test results, and outbound tracking">
            <Table
              columns={[
                { key: 'case_number', label: 'Case #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.case_number}</span> },
                { key: 'diagnostics', label: 'Diagnostics', className: 'max-w-xs text-xs text-slate-300' },
                { key: 'quote_amount', label: 'Quote', render: (r) => r.quote_amount > 0 ? `$${r.quote_amount.toFixed(2)}` : 'Warranty' },
                { key: 'quote_status', label: 'Quote Status', render: (r) => <Badge>{r.quote_status}</Badge> },
                { key: 'final_test_result', label: 'Final Test' },
                { key: 'outbound_tracking', label: 'Outbound', render: (r) => r.outbound_tracking || '—' },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                {
                  key: 'action',
                  label: 'Action',
                  render: (r) => r.quote_status === 'Pending' && hasCapability(user, 'repair:approve_quote') ? (
                    <button onClick={() => handleApproveQuote(r)} className="text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 rounded-lg">Approve</button>
                  ) : '—',
                },
              ]}
              rows={repairCases}
            />
          </Card>
        )}

        {tab === 'warranty' && (
          <Card title="Warranty Coverage & Claims" subtitle="Eligibility checks, failure modes, and claim approvals">
            <Table
              columns={[
                { key: 'claim_number', label: 'Claim #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.claim_number}</span> },
                { key: 'part_number', label: 'Part #' },
                { key: 'serial_number', label: 'Serial #' },
                { key: 'coverage_status', label: 'Coverage' },
                { key: 'failure_mode', label: 'Failure Mode' },
                { key: 'claim_amount', label: 'Amount', render: (r) => <span className="text-white font-semibold">${r.claim_amount.toFixed(2)}</span> },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              ]}
              rows={warrantyClaims}
            />
          </Card>
        )}

        {tab === 'spares' && (
          <div className="space-y-5">
            <Card title="Spare Parts Catalog" subtitle="Stock availability, cross-references, and one-click ordering">
              <Table
                columns={[
                  { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.part_number}</span> },
                  { key: 'name', label: 'Name', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
                  { key: 'category', label: 'Category' },
                  { key: 'stock_qty', label: 'Stock', render: (r) => <b className="text-white">{r.stock_qty}</b> },
                  { key: 'unit_price', label: 'Unit Price', render: (r) => `$${r.unit_price.toFixed(2)}` },
                  { key: 'lead_time_days', label: 'Lead Time', render: (r) => `${r.lead_time_days}d` },
                  { key: 'cross_ref', label: 'Cross-Ref', render: (r) => <span className="font-mono text-xs text-slate-400">{r.cross_ref}</span> },
                  {
                    key: 'order',
                    label: 'Order',
                    render: (r) => hasCapability(user, 'spares:order') ? (
                      <button
                        disabled={r.stock_qty === 0}
                        onClick={() => handleOrderSpare(r.part_number)}
                        className="btn-3d-primary inline-flex items-center gap-1 text-xs font-medium text-white px-2.5 py-1 rounded-lg disabled:opacity-40"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" /> Order 1
                      </button>
                    ) : <span className="text-xs text-slate-500">Read Only</span>,
                  },
                ]}
                rows={spareParts}
              />
            </Card>
            <Card title="Recent Spare Part Orders">
              <Table
                columns={[
                  { key: 'order_number', label: 'Order #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.order_number}</span> },
                  { key: 'part_number', label: 'Part #' },
                  { key: 'qty', label: 'Qty' },
                  { key: 'total_price', label: 'Total', render: (r) => `$${Number(r.total_price || 0).toFixed(2)}` },
                  { key: 'eta_date', label: 'ETA' },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
                rows={sparePartOrders}
              />
            </Card>
          </div>
        )}

        {tab === 'eol' && (
          <Card title="End-of-Life (EOL) & LTB Programs" subtitle="Last-time-buy deadlines, consignment storage & migration tracking">
            <Table
              columns={[
                { key: 'notice_number', label: 'Notice #', render: (r) => <span className="font-mono text-xs font-semibold text-rose-300">{r.notice_number}</span> },
                { key: 'part_number', label: 'Part #' },
                { key: 'affected_project', label: 'Project' },
                { key: 'eol_date', label: 'EOL Date' },
                { key: 'ltb_deadline', label: 'LTB Deadline' },
                { key: 'storage_qty', label: 'LTB Storage' },
                { key: 'redesign_status', label: 'Redesign' },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              ]}
              rows={eolNotices}
            />
          </Card>
        )}
      </div>

      <Modal open={showRma} onClose={() => setShowRma(false)} title="Submit Self-Service RMA Request">
        <form onSubmit={handleCreateRma} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Part Number</label>
              <input required value={rmaForm.part_number} onChange={(e) => setRmaForm({ ...rmaForm, part_number: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Serial Number</label>
              <input value={rmaForm.serial_number} onChange={(e) => setRmaForm({ ...rmaForm, serial_number: e.target.value })} placeholder="SN-APX-99412" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Reason Code</label>
              <select value={rmaForm.reason_code} onChange={(e) => setRmaForm({ ...rmaForm, reason_code: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>No Power Output</option><option>Thermal Fault</option><option>Image Artifact</option><option>Physical Damage</option><option>Firmware Fault</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Qty</label>
              <input type="number" min="1" value={rmaForm.qty} onChange={(e) => setRmaForm({ ...rmaForm, qty: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Symptom Description</label>
            <textarea rows={3} required value={rmaForm.description} onChange={(e) => setRmaForm({ ...rmaForm, description: e.target.value })} placeholder="Describe failure observed during integration or field use…" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowRma(false)} className="btn-3d-ghost px-4 py-2 text-sm rounded-xl">Cancel</button>
            <button type="submit" className="btn-3d-primary px-4 py-2 text-sm text-white rounded-xl">Submit RMA</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
