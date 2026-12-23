import React, { useEffect, useState } from 'react';
import { Plus, Download, CheckCircle, AlertCircle, GitBranch, Layers, ClipboardCheck, FileText } from 'lucide-react';
import { apiFetch, downloadExport, hasCapability } from '../api';
import { Badge, Card, HealthDot, Modal, PageHeader, Table, Tabs } from '../components/ui';
import Tilt3D from '../components/Tilt3D';

export default function ProgramsView({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('portfolio');
  const [showNewProj, setShowNewProj] = useState(false);
  const [showNewEco, setShowNewEco] = useState(false);
  const [projForm, setProjForm] = useState({ program_id: '', code: '', name: '', stage: 'NPI', health: 'Green', target_date: '2027-06-30', status_note: '' });
  const [ecoForm, setEcoForm] = useState({ project_id: '', type: 'ECO', title: '', revision_from: 'Rev A', revision_to: 'Rev B', impact_summary: '' });

  const load = () => apiFetch('/api/programs').then(setData).catch(console.error);
  useEffect(() => { load(); }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading program tracking…</div>;

  const { programs, projects, milestones, stageGates, workOrders, bomItems, ecos } = data;

  async function handleCreateProject(e) {
    e.preventDefault();
    await apiFetch('/api/projects', { method: 'POST', body: JSON.stringify({ ...projForm, program_id: projForm.program_id || programs[0]?.id }) });
    setShowNewProj(false);
    setProjForm({ program_id: '', code: '', name: '', stage: 'NPI', health: 'Green', target_date: '2027-06-30', status_note: '' });
    load();
  }

  async function handleCreateEco(e) {
    e.preventDefault();
    await apiFetch('/api/ecos', { method: 'POST', body: JSON.stringify({ ...ecoForm, project_id: ecoForm.project_id || projects[0]?.id }) });
    setShowNewEco(false);
    setEcoForm({ project_id: '', type: 'ECO', title: '', revision_from: 'Rev A', revision_to: 'Rev B', impact_summary: '' });
    load();
  }

  async function handleUpdateMilestone(id, status) {
    await apiFetch(`/api/milestones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, actual_end: status === 'Completed' ? new Date().toISOString().slice(0, 10) : null }),
    });
    load();
  }

  async function handleEcoStatus(id, status) {
    await apiFetch(`/api/ecos/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    load();
  }

  const ganttStart = new Date('2026-07-01').getTime();
  const ganttEnd = new Date('2027-04-30').getTime();
  const ganttSpan = ganttEnd - ganttStart;
  const pctPos = (dateStr) => {
    const t = new Date(dateStr || '2026-10-01').getTime();
    return Math.max(0, Math.min(100, ((t - ganttStart) / ganttSpan) * 100));
  };

  return (
    <div>
      <PageHeader
        title="Program & Project Tracking"
        subtitle="R&D → NPI → Production portfolio health, Gantt milestones, stage gates, work orders, BOM & ECO log."
        actions={
          <>
            {hasCapability(user, 'exports:download') && (
              <>
                <button onClick={() => downloadExport('/api/export/projects?format=csv', 'factoryiq-projects.csv')} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
                  <Download className="w-4 h-4" /> Export CSV
                </button>
                <button onClick={() => downloadExport('/api/export/evidence-pack', 'factoryiq-evidence-pack.json')} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
                  <FileText className="w-4 h-4" /> Evidence Pack
                </button>
              </>
            )}
            {hasCapability(user, 'eco:create') && (
              <button onClick={() => setShowNewEco(true)} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl text-cyan-300 border-cyan-400/30">
                <GitBranch className="w-4 h-4" /> New ECO
              </button>
            )}
            {hasCapability(user, 'projects:create') && (
              <button onClick={() => setShowNewProj(true)} className="btn-3d-primary inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-1.5 rounded-xl text-white">
                <Plus className="w-4 h-4" /> New Project
              </button>
            )}
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'portfolio', label: 'Portfolio & Projects', count: projects.length },
          { id: 'gantt', label: 'Gantt Milestones', count: milestones.length },
          { id: 'gates', label: 'R&D/NPI Stage Gates', count: stageGates.length, icon: ClipboardCheck },
          { id: 'workorders', label: 'Work Orders', count: workOrders.length },
          { id: 'eco', label: 'BOM & ECO Log', count: ecos.length, icon: Layers },
        ]}
      />

      <div className="mt-5">
        {tab === 'portfolio' && (
          <div className="space-y-5">
            <div className="grid md:grid-cols-3 gap-4">
              {programs.map((p) => (
                <Tilt3D key={p.id} intensity={7} scale={1.02} className="rounded-2xl">
                  <div className="kpi-3d rounded-2xl p-5 h-full">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-semibold text-cyan-300">{p.code}</span>
                        <h4 className="text-sm font-bold text-white mt-0.5">{p.name}</h4>
                        <div className="text-xs text-slate-400">{p.customer_name} · {p.site_name}</div>
                      </div>
                      <HealthDot health={p.health} />
                    </div>
                    <p className="text-xs text-slate-300 mt-3">{p.summary}</p>
                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <Badge tone="blue">{p.phase}</Badge>
                      <span className="font-semibold text-white">OTD: {p.on_time_pct}%</span>
                    </div>
                  </div>
                </Tilt3D>
              ))}
            </div>

            <Card title="All Projects" subtitle="Health, stage, owner, target dates, and risk status">
              <Table
                columns={[
                  { key: 'code', label: 'Code', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.code}</span> },
                  { key: 'name', label: 'Project Name', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
                  { key: 'customer_name', label: 'Customer' },
                  { key: 'stage', label: 'Stage', render: (r) => <Badge tone="blue">{r.stage}</Badge> },
                  { key: 'health', label: 'Health', render: (r) => <HealthDot health={r.health} /> },
                  {
                    key: 'progress_pct',
                    label: 'Progress',
                    render: (r) => (
                      <div className="flex items-center gap-2 min-w-[110px]">
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div className="bar-animate-3d h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full" style={{ width: `${r.progress_pct}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-white">{r.progress_pct}%</span>
                      </div>
                    ),
                  },
                  { key: 'target_date', label: 'Target Date' },
                  { key: 'risk_flag', label: 'Risk Flag', render: (r) => (r.risk_flag ? <Badge tone="rose">{r.risk_flag}</Badge> : <span className="text-slate-500 text-xs">None</span>) },
                ]}
                rows={projects}
              />
            </Card>
          </div>
        )}

        {tab === 'gantt' && (
          <Card title="Planned vs Actual Gantt Timeline" subtitle="Jul 2026 – Apr 2027 · Critical path flags, dependencies, and delay reasons">
            <div className="space-y-3">
              <div className="hidden md:flex text-[11px] font-semibold text-slate-400 uppercase pl-64 pr-36 justify-between border-b border-white/10 pb-2">
                <span>Jul 26</span><span>Sep 26</span><span>Nov 26</span><span>Jan 27</span><span>Mar 27</span>
              </div>
              {milestones.map((m) => {
                const left = pctPos(m.planned_start);
                const width = Math.max(4, pctPos(m.planned_end) - left);
                const barColor =
                  m.status === 'Completed'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400 shadow-[0_4px_12px_rgba(16,185,129,0.4)]'
                    : m.status === 'Delayed'
                      ? 'bg-gradient-to-r from-rose-500 to-pink-500 shadow-[0_4px_12px_rgba(244,63,94,0.4)]'
                      : m.status === 'At Risk'
                        ? 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_4px_12px_rgba(245,158,11,0.4)]'
                        : 'bg-gradient-to-r from-blue-500 to-cyan-400 shadow-[0_4px_12px_rgba(59,130,246,0.4)]';
                return (
                  <div key={m.id} className="flex flex-col md:flex-row md:items-center gap-2 py-2.5 border-b border-white/[0.06]">
                    <div className="md:w-64 shrink-0 pr-2">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        {m.critical_path === 1 && <span title="Critical Path" className="w-2 h-2 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185] inline-block" />}
                        {m.name}
                      </div>
                      <div className="text-[11px] text-slate-400">{m.owner} {m.dependency ? `· Dep: ${m.dependency}` : ''}</div>
                      {m.delay_reason && <div className="text-[11px] text-rose-300 mt-0.5 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {m.delay_reason}</div>}
                    </div>
                    <div className="flex-1 h-7 bg-slate-900/90 border border-white/10 rounded-lg relative overflow-hidden">
                      <div
                        className={`bar-animate-3d absolute top-1 bottom-1 rounded-md ${barColor} flex items-center px-2 text-[10px] font-semibold text-white truncate`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${m.planned_start} → ${m.planned_end}`}
                      >
                        {m.status}
                      </div>
                    </div>
                    <div className="md:w-36 shrink-0 flex items-center justify-end gap-1.5">
                      <Badge>{m.status}</Badge>
                      {m.status !== 'Completed' && hasCapability(user, 'milestones:update') && (
                        <button
                          onClick={() => handleUpdateMilestone(m.id, 'Completed')}
                          title="Mark Completed"
                          className="p-1 text-emerald-400 hover:bg-emerald-500/20 rounded-lg"
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {tab === 'gates' && (
          <Card title="R&D / NPI Stage Gates" subtitle="Requirements traceability, design review approvals, prototype iterations & qualification">
            <Table
              columns={[
                { key: 'gate_name', label: 'Stage Gate', render: (r) => <span className="font-semibold text-white">{r.gate_name}</span> },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                { key: 'requirements_pct', label: 'Req Traceability', render: (r) => <span className="font-semibold text-cyan-300">{r.requirements_pct}%</span> },
                { key: 'design_review_status', label: 'Design Review' },
                { key: 'prototype_iter', label: 'Proto Iter.', render: (r) => <span>Iter #{r.prototype_iter}</span> },
                { key: 'qualification_status', label: 'Qualification', render: (r) => <Badge>{r.qualification_status}</Badge> },
                { key: 'approver', label: 'Approver' },
              ]}
              rows={stageGates}
            />
          </Card>
        )}

        {tab === 'workorders' && (
          <Card title="Work-Order Drill-Down" subtitle="Build stages, line/shift progress, throughput, cycle time, and bottleneck indicators">
            <Table
              columns={[
                { key: 'wo_number', label: 'Work Order', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.wo_number}</span> },
                { key: 'line_name', label: 'Line / Shift', render: (r) => `${r.line_name} · ${r.shift}` },
                { key: 'build_stage', label: 'Build Stage' },
                { key: 'output_qty', label: 'Output / Plan', render: (r) => `${r.output_qty} / ${r.plan_qty}` },
                { key: 'wip_qty', label: 'WIP' },
                { key: 'yield_pct', label: 'Yield', render: (r) => <span className={r.yield_pct < 96 ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>{r.yield_pct}%</span> },
                { key: 'cycle_time_min', label: 'Cycle / Tput', render: (r) => `${r.cycle_time_min}m · ${r.throughput_hr}/hr` },
                { key: 'bottleneck_note', label: 'Bottleneck', render: (r) => r.bottleneck_note ? <span className="text-xs text-rose-300">{r.bottleneck_note}</span> : <span className="text-xs text-slate-500">—</span> },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
              ]}
              rows={workOrders}
            />
          </Card>
        )}

        {tab === 'eco' && (
          <div className="space-y-5">
            <Card title="ECO / ECR Change Log" subtitle="Engineering change orders, revision history, and impact summaries">
              <Table
                columns={[
                  { key: 'eco_number', label: 'ECO #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.eco_number}</span> },
                  { key: 'title', label: 'Title', render: (r) => <span className="font-semibold text-white">{r.title}</span> },
                  { key: 'rev', label: 'Rev', render: (r) => <span className="text-xs">{r.revision_from} → <b className="text-cyan-300">{r.revision_to}</b></span> },
                  { key: 'impact_summary', label: 'Impact Summary', className: 'max-w-xs text-xs text-slate-400' },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                  {
                    key: 'actions',
                    label: 'Action',
                    render: (r) => r.status !== 'Released' ? (
                      hasCapability(user, 'eco:approve') ? (
                        <button onClick={() => handleEcoStatus(r.id, 'Released')} className="text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 hover:bg-emerald-500/25 px-2.5 py-1 rounded-lg">
                          Approve &amp; Release
                        </button>
                      ) : <span className="text-xs text-slate-500">Approval Restricted</span>
                    ) : <span className="text-xs text-slate-500">Released</span>,
                  },
                ]}
                rows={ecos}
              />
            </Card>

            <Card title="Interactive BOM & Availability Signals" subtitle="Part revisions, lifecycle status, stock vs required, and approved alternates">
              <Table
                columns={[
                  { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs font-semibold text-white">{r.part_number}</span> },
                  { key: 'description', label: 'Description' },
                  { key: 'revision', label: 'Rev' },
                  { key: 'lifecycle_status', label: 'Lifecycle', render: (r) => <Badge>{r.lifecycle_status}</Badge> },
                  {
                    key: 'stock_qty',
                    label: 'Stock / Req',
                    render: (r) => <span className={r.stock_qty < r.required_qty ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>{r.stock_qty} / {r.required_qty}</span>,
                  },
                  { key: 'alternate_part', label: 'Alternate', render: (r) => <span className="font-mono text-xs text-slate-400">{r.alternate_part}</span> },
                  { key: 'supplier_name', label: 'Supplier' },
                ]}
                rows={bomItems}
              />
            </Card>
          </div>
        )}
      </div>

      <Modal open={showNewProj} onClose={() => setShowNewProj(false)} title="Create New Project">
        <form onSubmit={handleCreateProject} className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-300">Program</label>
            <select value={projForm.program_id} onChange={(e) => setProjForm({ ...projForm, program_id: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
              {programs.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Project Code</label>
              <input required value={projForm.code} onChange={(e) => setProjForm({ ...projForm, code: e.target.value })} placeholder="APX-FC5-IO" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Stage</label>
              <select value={projForm.stage} onChange={(e) => setProjForm({ ...projForm, stage: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>R&amp;D</option><option>NPI</option><option>Production</option><option>Sustaining</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Project Name</label>
            <input required value={projForm.name} onChange={(e) => setProjForm({ ...projForm, name: e.target.value })} placeholder="Avionics I/O Expansion Card" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Health</label>
              <select value={projForm.health} onChange={(e) => setProjForm({ ...projForm, health: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>Green</option><option>Yellow</option><option>Red</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Target Date</label>
              <input type="date" value={projForm.target_date} onChange={(e) => setProjForm({ ...projForm, target_date: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Status Note</label>
            <textarea rows={2} value={projForm.status_note} onChange={(e) => setProjForm({ ...projForm, status_note: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewProj(false)} className="btn-3d-ghost px-4 py-2 text-sm rounded-xl">Cancel</button>
            <button type="submit" className="btn-3d-primary px-4 py-2 text-sm text-white rounded-xl">Create Project</button>
          </div>
        </form>
      </Modal>

      <Modal open={showNewEco} onClose={() => setShowNewEco(false)} title="Submit ECO / ECR">
        <form onSubmit={handleCreateEco} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Project</label>
              <select value={ecoForm.project_id} onChange={(e) => setEcoForm({ ...ecoForm, project_id: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Type</label>
              <select value={ecoForm.type} onChange={(e) => setEcoForm({ ...ecoForm, type: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm">
                <option>ECO</option><option>ECR</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Title</label>
            <input required value={ecoForm.title} onChange={(e) => setEcoForm({ ...ecoForm, title: e.target.value })} placeholder="Change solder paste alloy to SAC305" className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-300">Revision From</label>
              <input value={ecoForm.revision_from} onChange={(e) => setEcoForm({ ...ecoForm, revision_from: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300">Revision To</label>
              <input value={ecoForm.revision_to} onChange={(e) => setEcoForm({ ...ecoForm, revision_to: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-300">Impact Summary</label>
            <textarea rows={2} required value={ecoForm.impact_summary} onChange={(e) => setEcoForm({ ...ecoForm, impact_summary: e.target.value })} className="mt-1 w-full border rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setShowNewEco(false)} className="btn-3d-ghost px-4 py-2 text-sm rounded-xl">Cancel</button>
            <button type="submit" className="btn-3d-primary px-4 py-2 text-sm text-white rounded-xl">Submit Change</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
