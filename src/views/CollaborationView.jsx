import React, { useEffect, useState } from 'react';
import { MessageSquare, FileText, BookOpen, Cpu, Send, Plus } from 'lucide-react';
import { apiFetch, hasCapability } from '../api';
import { Badge, Card, PageHeader, Table, Tabs } from '../components/ui';
import DigitalTwin3D from '../components/DigitalTwin3D';
import Tilt3D from '../components/Tilt3D';

export default function CollaborationView({ user }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('threads');
  const [selectedThread, setSelectedThread] = useState(null);
  const [reply, setReply] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [annNote, setAnnNote] = useState('');

  const load = () =>
    apiFetch('/api/collaboration').then((res) => {
      setData(res);
      if (!selectedThread && res.threads.length) setSelectedThread(res.threads[0].id);
      if (!selectedDoc && res.documents.length) setSelectedDoc(res.documents[0].id);
    });

  useEffect(() => { load(); }, []);

  if (!data) return <div className="p-8 text-sm text-slate-400">Loading collaboration hub…</div>;
  const { documents, annotations, threads, messages, knowledgeArticles, bomItems } = data;

  const activeMsgs = messages.filter((m) => m.thread_id === selectedThread);
  const activeDoc = documents.find((d) => d.id === selectedDoc);
  const activeAnns = annotations.filter((a) => a.document_id === selectedDoc);

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim() || !selectedThread) return;
    await apiFetch(`/api/threads/${selectedThread}/messages`, { method: 'POST', body: JSON.stringify({ body: reply }) });
    setReply('');
    load();
  }

  async function addAnnotation(e) {
    e.preventDefault();
    if (!annNote.trim() || !selectedDoc) return;
    await apiFetch(`/api/documents/${selectedDoc}/annotations`, { method: 'POST', body: JSON.stringify({ note: annNote, section_ref: 'Markup Review' }) });
    setAnnNote('');
    load();
  }

  return (
    <div>
      <PageHeader
        title="Collaboration, Documents & Knowledge"
        subtitle="Project-scoped threads, document versioning & markup annotations, interactive 3D CAD/BOM viewer & knowledge base."
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'threads', label: 'Project Threads', count: threads.length, icon: MessageSquare },
          { id: 'documents', label: 'Documents & Markup', count: documents.length, icon: FileText },
          { id: 'viewer', label: '3D Engineering Viewer', icon: Cpu },
          { id: 'kb', label: 'Knowledge Base & SLAs', count: knowledgeArticles.length, icon: BookOpen },
        ]}
      />

      <div className="mt-5">
        {tab === 'threads' && (
          <div className="grid lg:grid-cols-3 gap-5">
            <Card title="Threads" subtitle="Searchable project discussions" className="lg:col-span-1">
              <div className="space-y-2.5">
                {threads.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSelectedThread(t.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${selectedThread === t.id ? 'border-blue-400/60 bg-blue-500/15 shadow-[0_8px_20px_-6px_rgba(59,130,246,0.35)]' : 'border-white/10 bg-slate-900/50 hover:bg-white/[0.04]'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="blue">{t.category}</Badge>
                      <span className="text-[10px] text-slate-400">{t.updated_at?.slice(0, 10)}</span>
                    </div>
                    <div className="text-xs font-semibold text-white mt-1.5">{t.subject}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">By {t.created_by}</div>
                  </button>
                ))}
              </div>
            </Card>
            <Card title={threads.find((t) => t.id === selectedThread)?.subject || 'Conversation'} className="lg:col-span-2">
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1 mb-4">
                {activeMsgs.map((m) => (
                  <div key={m.id} className="p-3.5 rounded-xl bg-slate-900/70 border border-white/10">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">{m.author} <span className="font-normal text-slate-400">({m.role})</span></span>
                      <span className="text-[11px] text-slate-400">{m.created_at?.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <p className="text-sm text-slate-200 mt-1.5">{m.body}</p>
                    {m.attachment_name && (
                      <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-cyan-300 bg-cyan-500/10 px-2.5 py-1 rounded-lg border border-cyan-400/25">
                        <FileText className="w-3.5 h-3.5" /> {m.attachment_name}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {hasCapability(user, 'threads:post') && (
                <form onSubmit={sendReply} className="flex gap-2">
                  <input
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Reply to thread…"
                    className="flex-1 border rounded-xl px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button type="submit" className="btn-3d-primary px-4 py-2 text-white rounded-xl text-sm font-medium inline-flex items-center gap-1.5">
                    <Send className="w-4 h-4" /> Send
                  </button>
                </form>
              )}
            </Card>
          </div>
        )}

        {tab === 'documents' && (
          <div className="grid lg:grid-cols-3 gap-5">
            <Card title="Controlled Document Library" subtitle="Baselines, revisions & approvals" className="lg:col-span-2">
              <Table
                columns={[
                  { key: 'doc_number', label: 'Doc #', render: (r) => <button onClick={() => setSelectedDoc(r.id)} className="font-mono text-xs font-semibold text-cyan-300 hover:underline">{r.doc_number}</button> },
                  { key: 'title', label: 'Title', render: (r) => <span className="font-semibold text-white">{r.title}</span> },
                  { key: 'category', label: 'Category' },
                  { key: 'revision', label: 'Rev' },
                  { key: 'baseline', label: 'Baseline', render: (r) => <span className="font-mono text-xs">{r.baseline}</span> },
                  { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
                ]}
                rows={documents}
              />
            </Card>
            <Card title="Markup & Annotations" subtitle={activeDoc ? `${activeDoc.doc_number} (${activeDoc.revision})` : 'Select document'}>
              <div className="space-y-2.5 max-h-64 overflow-y-auto mb-3">
                {activeAnns.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">No annotations on this revision yet.</div>
                ) : activeAnns.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs">
                    <div className="flex justify-between font-semibold text-white"><span>{a.author}</span><Badge>{a.status}</Badge></div>
                    <div className="text-[11px] text-slate-400">{a.section_ref} · {a.created_at}</div>
                    <div className="text-slate-200 mt-1">{a.note}</div>
                  </div>
                ))}
              </div>
              {hasCapability(user, 'docs:annotate') && (
                <form onSubmit={addAnnotation} className="flex gap-2">
                  <input value={annNote} onChange={(e) => setAnnNote(e.target.value)} placeholder="Add review markup note…" className="flex-1 border rounded-xl px-2.5 py-1.5 text-xs" />
                  <button type="submit" className="btn-3d-primary px-3 py-1.5 text-white rounded-xl text-xs font-medium inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Add</button>
                </form>
              )}
            </Card>
          </div>
        )}

        {tab === 'viewer' && (
          <div className="grid lg:grid-cols-2 gap-5">
            <DigitalTwin3D
              title="3D CAD / PCBA Exploded Assembly Viewer"
              height={340}
              bomItems={bomItems}
            />
            <Card title="Interactive BOM Availability Signals" subtitle="Real-time lifecycle & stock overlay">
              <Table
                columns={[
                  { key: 'part_number', label: 'Part #', render: (r) => <span className="font-mono text-xs font-semibold text-cyan-300">{r.part_number}</span> },
                  { key: 'category', label: 'Type' },
                  { key: 'lifecycle_status', label: 'Lifecycle', render: (r) => <Badge>{r.lifecycle_status}</Badge> },
                  { key: 'stock_qty', label: 'Signal', render: (r) => r.stock_qty >= r.required_qty ? <Badge tone="emerald">Sufficient ({r.stock_qty})</Badge> : <Badge tone="rose">Shortage ({r.stock_qty}/{r.required_qty})</Badge> },
                ]}
                rows={bomItems}
              />
            </Card>
          </div>
        )}

        {tab === 'kb' && (
          <div className="grid md:grid-cols-2 gap-4">
            {knowledgeArticles.map((kb) => (
              <Tilt3D key={kb.id} intensity={6} scale={1.015} className="rounded-2xl">
                <div className="kpi-3d rounded-2xl p-5 h-full">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone="indigo">{kb.category}</Badge>
                    <span className="text-[11px] font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 rounded-full">{kb.sla_tag}</span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-2.5">{kb.title}</h4>
                  <p className="text-xs text-slate-400 mt-1">{kb.summary}</p>
                  <div className="mt-3 p-3 rounded-xl bg-slate-900/70 border border-white/10 text-xs text-slate-200">{kb.content}</div>
                  <div className="mt-3 text-[11px] text-slate-500">Owner: {kb.owner} · Updated {kb.updated_at}</div>
                </div>
              </Tilt3D>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
