import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, Database, Share2, Bookmark, History, FileDown, Printer } from 'lucide-react';
import { apiFetch, downloadExport, hasCapability } from '../api';
import { Badge, Card, PageHeader, Table, Tabs } from '../components/ui';
import Tilt3D from '../components/Tilt3D';

export default function AnalyticsView({ user }) {
  const [tab, setTab] = useState('exports');
  const [integrations, setIntegrations] = useState([]);
  const [savedViews, setSavedViews] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [newViewName, setNewViewName] = useState('');
  const [syncing, setSyncing] = useState('');

  const loadAll = () => {
    apiFetch('/api/integrations').then(setIntegrations).catch(console.error);
    apiFetch('/api/saved-views').then(setSavedViews).catch(console.error);
    apiFetch('/api/audit-logs').then(setAuditLogs).catch(console.error);
  };

  useEffect(() => { loadAll(); }, []);

  async function handleSync(id) {
    setSyncing(id);
    await apiFetch(`/api/integrations/${id}/sync`, { method: 'POST' });
    setSyncing('');
    loadAll();
  }

  async function handleSaveView(e) {
    e.preventDefault();
    if (!newViewName.trim()) return;
    await apiFetch('/api/saved-views', { method: 'POST', body: JSON.stringify({ name: newViewName, module: 'programs', filters: { health: 'Yellow,Red' } }) });
    setNewViewName('');
    loadAll();
  }

  const exportItems = [
    { title: 'Projects & Portfolio CSV', desc: 'Health, stage, progress, target date & risk flags', path: '/api/export/projects?format=csv', file: 'factoryiq-projects.csv' },
    { title: 'NCR / CAPA Quality Log CSV', desc: 'Open and closed non-conformances with 8D step', path: '/api/export/ncrs?format=csv', file: 'factoryiq-ncrs.csv' },
    { title: 'Global Inventory CSV', desc: 'Bins, allocated vs available, lifecycle status', path: '/api/export/inventory?format=csv', file: 'factoryiq-inventory.csv' },
    { title: 'After-Sales RMA Report CSV', desc: 'Reason codes, triage status & tracking numbers', path: '/api/export/rmas?format=csv', file: 'factoryiq-rmas.csv' },
    { title: 'Audit & Compliance Bundle', desc: 'Bulk package: certs, audits, NCRs & release docs (JSON)', path: '/api/export/audit-bundle', file: 'factoryiq-audit-bundle.json' },
    { title: 'Project Evidence Pack', desc: 'Bulk package: stage gates, ECOs, FAI/PPAP artifacts (JSON)', path: '/api/export/evidence-pack', file: 'factoryiq-evidence-pack.json' },
  ];

  return (
    <div>
      <PageHeader
        title="Reports, Exports & Integrations"
        subtitle="Self-serve exports, bulk download bundles, saved views, ERP/MES/PLM/QMS/WMS connectors & auditable history."
        actions={
          <button onClick={() => window.print()} className="btn-3d-ghost inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-xl">
            <Printer className="w-4 h-4" /> Print / Save PDF
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'exports', label: 'Export Center & Bundles', icon: FileDown },
          { id: 'views', label: 'Saved Views', count: savedViews.length, icon: Bookmark },
          { id: 'integrations', label: 'Integrations Hub', count: integrations.length, icon: Database },
          { id: 'audit', label: 'Audit History Log', count: auditLogs.length, icon: History },
        ]}
      />

      <div className="mt-5">
        {tab === 'exports' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exportItems.map((ex) => (
              <Tilt3D key={ex.title} intensity={8} scale={1.025} className="rounded-2xl">
                <div className="kpi-3d rounded-2xl p-5 h-full flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white">{ex.title}</h4>
                    <p className="text-xs text-slate-400 mt-1.5">{ex.desc}</p>
                  </div>
                  <button
                    disabled={!hasCapability(user, 'exports:download')}
                    onClick={() => downloadExport(ex.path, ex.file)}
                    className="btn-3d-primary mt-5 w-full py-2 px-3 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" /> {hasCapability(user, 'exports:download') ? 'Download Package' : 'Export Restricted'}
                  </button>
                </div>
              </Tilt3D>
            ))}
          </div>
        )}

        {tab === 'views' && (
          <div className="space-y-5">
            {hasCapability(user, 'views:save') && (
              <Card title="Save Custom Filter View" subtitle="Create shareable report links">
                <form onSubmit={handleSaveView} className="flex gap-2 max-w-lg">
                  <input value={newViewName} onChange={(e) => setNewViewName(e.target.value)} placeholder="e.g., Q1 Critical Deliveries…" className="flex-1 border rounded-xl px-3 py-2 text-sm" />
                  <button type="submit" className="btn-3d-primary px-4 py-2 text-white rounded-xl text-sm font-medium">Save View</button>
                </form>
              </Card>
            )}
            <Card title="Saved Views & Shareable Links">
              <Table
                columns={[
                  { key: 'name', label: 'View Name', render: (r) => <span className="font-semibold text-white">{r.name}</span> },
                  { key: 'module', label: 'Module', render: (r) => <Badge tone="blue">{r.module}</Badge> },
                  { key: 'filters_json', label: 'Filters', render: (r) => <code className="text-xs bg-slate-800 text-cyan-300 px-2 py-0.5 rounded">{r.filters_json}</code> },
                  { key: 'share_token', label: 'Share Token', render: (r) => <span className="inline-flex items-center gap-1 text-xs font-mono text-cyan-300"><Share2 className="w-3 h-3" /> {r.share_token}</span> },
                  { key: 'created_at', label: 'Created' },
                ]}
                rows={savedViews}
              />
            </Card>
          </div>
        )}

        {tab === 'integrations' && (
          <Card title="Enterprise Integration Hub" subtitle="ERP, MES/Shop-Floor, PLM, QMS & WMS connectors">
            <Table
              columns={[
                { key: 'category', label: 'Layer', render: (r) => <Badge tone="indigo">{r.category}</Badge> },
                { key: 'system_name', label: 'System', render: (r) => <span className="font-semibold text-white">{r.system_name}</span> },
                { key: 'data_scope', label: 'Data Scope', className: 'max-w-xs text-xs text-slate-400' },
                { key: 'records_synced', label: 'Records', render: (r) => r.records_synced?.toLocaleString() },
                { key: 'latency_ms', label: 'Latency', render: (r) => `${r.latency_ms}ms` },
                { key: 'last_sync', label: 'Last Sync', render: (r) => r.last_sync?.slice(0, 16).replace('T', ' ') },
                { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                {
                  key: 'action',
                  label: 'Sync',
                  render: (r) => hasCapability(user, 'integrations:sync') ? (
                    <button onClick={() => handleSync(r.id)} className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 bg-blue-500/15 border border-blue-400/30 hover:bg-blue-500/25 px-2.5 py-1 rounded-lg">
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing === r.id ? 'animate-spin' : ''}`} /> Sync Now
                    </button>
                  ) : <span className="text-xs text-slate-500">Read Only</span>,
                },
              ]}
              rows={integrations}
            />
          </Card>
        )}

        {tab === 'audit' && (
          <Card title="Auditable Activity History" subtitle="Real-time change trail persisted in SQLite">
            <Table
              columns={[
                { key: 'created_at', label: 'Timestamp', render: (r) => <span className="font-mono text-xs">{r.created_at?.slice(0, 19).replace('T', ' ')}</span> },
                { key: 'actor', label: 'Actor', render: (r) => <span className="font-semibold text-white">{r.actor}</span> },
                { key: 'role', label: 'Role' },
                { key: 'entity_type', label: 'Entity', render: (r) => <Badge tone="slate">{r.entity_type}</Badge> },
                { key: 'entity_id', label: 'Ref', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.entity_id}</span> },
                { key: 'action', label: 'Action' },
                { key: 'details', label: 'Details', className: 'max-w-sm text-xs text-slate-400' },
              ]}
              rows={auditLogs}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
