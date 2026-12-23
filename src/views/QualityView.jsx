import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, Download, AlertTriangle, ClipboardList, Activity } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine } from 'recharts';
import { apiFetch, downloadExport, hasCapability } from '../api';
import { Badge, Card, Modal, PageHeader, Table, Tabs } from '../components/ui';

const chartTooltipStyle = {
  backgroundColor: 'rgba(15, 23, 42, 0.94)',
  border: '1px solid rgba(148, 163, 184, 0.25)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

export default function QualityView({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('ncrs');
  const [spcChar, setSpcChar] = useState('Coat Thickness (µm)');
  const [showNewNcr, setShowNewNcr] = useState(false);
  const [ncrForm, setNcrForm] = useState({ title: '', severity: 'Major', site_id: 'SITE-AUS', defect_summary: '', containment: '', rca_5why: '', fishbone_factor: 'Machine' });

  const load = () => apiFetch('/api/quality').then(setData).catch(console.error);
  useEffect(() => { load(); }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading quality & compliance…</div>;

  const { certifications, ncrs, spcMetrics, audits } = data;
  const spcChars = [...new Set(spcMetrics.map((m) => m.characteristic))];
  const spcData = spcMetrics.filter((m) => m.characteristic === spcChar);
  const latestSpc = spcData[0] || { cl: 50, ucl: 51, lcl: 49, cp: 1.33, cpk: 1.33 };

  async function handleCreateNcr(e) {
    e.preventDefault();
    await apiFetch('/api/ncrs', { method: 'POST', body: JSON.stringify(ncrForm) });
    setShowNewNcr(false);
    setNcrForm({ title: '', severity: 'Major', site_id: 'SITE-AUS', defect_summary: '', containment: '', rca_5why: '', fishbone_factor: 'Machine' });
    load();
  }

  async function handleAdvanceNcr(ncr) {
    await apiFetch(`/api/ncrs/${ncr.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'Closed', eight_d_step: 'D8 — Team Closure', effectiveness_verified: true }),
    });
    load();
  }

  return (
    <div>
      <PageHeader
        title="Quality Management & Compliance"
        subtitle="ISO/IATF/AS/NADCAP/FDA certifications, NCR/CAPA/8D workflows, SPC control charts & audits."
        actions={
          <>
            {hasCapability(user, 'exports:download') && (
              <button onClick={() => downloadExport('/api/export/audit-bundle', 'factoryiq-audit-bundle.json')} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
                <Download className="w-4 h-4" /> Audit Bundle
              </button>
            )}
            {hasCapability(user, 'ncr:create') && (
              <button onClick={() => setShowNewNcr(true)} className="inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-[0_8px_20px_-4px_rgba(244,63,94,0.6)] border-t border-white/30 hover:brightness-110">
                <Plus className="w-4 h-4" /> Log NCR / CAPA
              </button>
            )}
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'ncrs', label: 'NCR / CAPA / 8D', count: ncrs.length, icon: AlertTriangle },
          { id: 'certs', label: 'Certifications & Expiry', count: certifications.length, icon: ShieldCheck },
          { id: 'spc', label: 'SPC & Cp/Cpk', icon: Activity },
          { id: 'audits', label: 'Audits & Gage R&R', count: audits.length, icon: ClipboardList },
        ]}
      />

      <div className="mt-5">
        {tab === 'ncrs' && (
          <Card title="NCR / CAPA / 8D Tracker" subtitle="Containment, 5-Why / Fishbone RCA, and effectiveness verification">
            <Table
              columns={[
                { key: 'ncr_number', label: 'NCR #', render: (r) => <span className="font-mono text-xs font-semibold text-rose-300">{r.ncr_number}</span> },
                { key: 'title', label: 'Issue', render: (r) => (<div><div className="font-semibold text-white">{r.title}</div><div className="text-[11px] text-slate-400">{r.rca_5why || r.defect_summary}</div></div>) },
                { key: 'severity', label: 'Severity', render: (r) => <Badge>{r.severity}</Badge> },
                { key: 'fishbone_factor', label: 'Fishbone' },
                { key: 'eight_d_step', label: '8D Step', render: (r) => <span className="text-xs font-medium text-cyan-300">{r.eight_d_step}</span> },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                {
                  key: 'action',
                  label: 'Action',
                  render: (r) => r.status !== 'Closed' ? (
                    hasCapability(user, 'ncr:close') ? (
                      <button onClick={() => handleAdvanceNcr(r)} className="text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 px-2.5 py-1 rounded-lg">
                        Verify &amp; Close
                      </button>
                    ) : <span className="text-xs text-slate-500">QE Only</span>
                  ) : <Badge tone="emerald">Verified</Badge>,
                },
              ]}
              rows={ncrs}
            />
          </Card>
        )}

        {tab === 'certs' && (
          <Card title="Certification & Compliance Library" subtitle="Expiry alerts, renewal tasks, and downloadable audit-ready packs">
            <Table
              columns={[
                { key: 'standard', label: 'Standard', render: (r) => <span className="font-semibold text-white">{r.standard}</span> },
                { key: 'scope', label: 'Scope' },
                { key: 'site_name', label: 'Site' },
                { key: 'cert_number', label: 'Cert #', render: (r) => <span className="font-mono text-xs text-cyan-300">{r.cert_number}</span> },
                { key: 'issuer', label: 'Issuer' },
                { key: 'expiry_date', label: 'Expiry Date' },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                { key: 'renewal_task', label: 'Renewal Task', render: (r) => <span className="text-xs text-slate-400">{r.renewal_task || '—'}</span> },
              ]}
              rows={certifications}
            />
          </Card>
        )}

        {tab === 'spc' && (
          <Card
            title="SPC X-Bar Control Chart"
            subtitle="Statistical process control with UCL, CL, LCL, and Cp/Cpk capability indices"
            action={
              <select value={spcChar} onChange={(e) => setSpcChar(e.target.value)} className="text-sm border rounded-xl px-3 py-1.5">
                {spcChars.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            }
          >
            <div className="flex flex-wrap gap-3 mb-4">
              <div className="px-3.5 py-2 rounded-xl bg-slate-900/70 border border-white/10 text-xs">Cp: <b className="text-white">{latestSpc.cp}</b></div>
              <div className={`px-3.5 py-2 rounded-xl border text-xs ${latestSpc.cpk < 1.33 ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'}`}>
                Cpk: <b>{latestSpc.cpk}</b> {latestSpc.cpk < 1.33 ? '(Below 1.33 Target)' : '(Capable)'}
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-slate-900/70 border border-white/10 text-xs">UCL: <b className="text-rose-300">{latestSpc.ucl}</b> · CL: <b className="text-emerald-300">{latestSpc.cl}</b> · LCL: <b className="text-rose-300">{latestSpc.lcl}</b></div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={spcData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="subgroup" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <ReferenceLine y={latestSpc.ucl} stroke="#fb7185" strokeDasharray="4 4" label={{ value: 'UCL', fill: '#fb7185', fontSize: 11 }} />
                  <ReferenceLine y={latestSpc.cl} stroke="#34d399" label={{ value: 'CL', fill: '#34d399', fontSize: 11 }} />
                  <ReferenceLine y={latestSpc.lcl} stroke="#fb7185" strokeDasharray="4 4" label={{ value: 'LCL', fill: '#fb7185', fontSize: 11 }} />
                  <Line type="monotone" dataKey="value" name={spcChar} stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 4, fill: '#38bdf8' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        {tab === 'audits' && (
          <Card title="Audit Schedules & Calibration / Gage R&R" subtitle="Checklists, findings closure, and measurement system status">
            <Table
              columns={[
                { key: 'audit_number', label: 'Audit #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.audit_number}</span> },
                { key: 'type', label: 'Audit Type', render: (r) => <span className="font-semibold text-white">{r.type}</span> },
                { key: 'standard', label: 'Standard' },
                { key: 'site_name', label: 'Site' },
                { key: 'scheduled_date', label: 'Date' },
                { key: 'checklist_pct', label: 'Checklist', render: (r) => `${r.checklist_pct}%` },
                { key: 'findings', label: 'Findings (Open / Closed)', render: (r) => `${r.findings_open} open / ${r.findings_closed} closed` },
                { key: 'gage_rr_status', label: 'Gage R&R' },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              ]}
              rows={audits}
            />
          </Card>
        )}
      </div>

      <Modal open={showNewNcr} onClose={() => setShowNewNcr(false)} title="Log Non-Conformance Report (NCR)">
        <form onSubmit={handleCreateNcr} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-300">Issue Title</label>
            <input required value={ncrForm.title} onChange={(e) => setNcrForm({ ...ncrForm, title: e.target.value })} placeholder="Reflow solder bridge on U4 pins" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Severity</label>
              <select value={ncrForm.severity} onChange={(e) => setNcrForm({ ...ncrForm, severity: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>Critical</option><option>Major</option><option>Minor</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Site</label>
              <select value={ncrForm.site_id} onChange={(e) => setNcrForm({ ...ncrForm, site_id: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option value="SITE-AUS">Austin</option><option value="SITE-PEN">Penang</option><option value="SITE-MUN">Munich</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Fishbone</label>
              <select value={ncrForm.fishbone_factor} onChange={(e) => setNcrForm({ ...ncrForm, fishbone_factor: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>Machine</option><option>Method</option><option>Material</option><option>Man</option><option>Environment</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Containment Action</label>
            <input value={ncrForm.containment} onChange={(e) => setNcrForm({ ...ncrForm, containment: e.target.value })} placeholder="Quarantine affected lot & inspect 100%" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Initial 5-Why RCA</label>
            <textarea rows={2} value={ncrForm.rca_5why} onChange={(e) => setNcrForm({ ...ncrForm, rca_5why: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewNcr(false)} className="btn-3d-ghost px-4 py-2 text-sm rounded-xl">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm bg-rose-600 text-white rounded-xl hover:bg-rose-500">Log NCR</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
