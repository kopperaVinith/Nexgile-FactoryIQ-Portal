import React from 'react';
import { X } from 'lucide-react';
import Tilt3D from './Tilt3D';

const TONES = {
  green: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  yellow: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  amber: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  red: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  rose: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
  blue: 'bg-blue-500/15 text-blue-300 ring-blue-400/30',
  indigo: 'bg-indigo-500/15 text-indigo-300 ring-indigo-400/30',
  slate: 'bg-slate-500/20 text-slate-300 ring-slate-400/25',
};

export function statusTone(status) {
  const s = String(status || '').toLowerCase();
  if (/(green|completed|approved|released|valid|connected|closed|aligned|pass|in stock|ready to ship|operational|low|received|confirmed)/.test(s)) return 'emerald';
  if (/(yellow|at risk|in progress|in review|pending|expiring|nrnd|processing|monitoring|medium|high load|degraded|quote issued|triage)/.test(s)) return 'amber';
  if (/(red|delayed|critical|blocked|eol|urgent|exception|hold|major|high|action required|capacity gap|constrained|error|ooc)/.test(s)) return 'rose';
  if (/(npi|r&d|production|shipped|in transit|scheduled)/.test(s)) return 'blue';
  return 'slate';
}

export function Badge({ children, tone }) {
  const t = tone || statusTone(children);
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap backdrop-blur-sm ${TONES[t] || TONES.slate}`}>
      {children}
    </span>
  );
}

export function HealthDot({ health }) {
  const color =
    health === 'Green'
      ? 'bg-emerald-400 shadow-[0_0_12px_#34d399]'
      : health === 'Yellow'
        ? 'bg-amber-400 shadow-[0_0_12px_#fbbf24]'
        : 'bg-rose-500 shadow-[0_0_12px_#f43f5e] animate-pulse';
  return (
    <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200">
      <span className={`w-2.5 h-2.5 rounded-full ${color}`} />
      {health}
    </span>
  );
}

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <div className={`glass-3d rounded-2xl card-enter-3d ${className}`}>
      {(title || action) && (
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            {title && <h3 className="text-sm font-semibold text-white tracking-tight">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

export function KpiCard({ label, value, sub, icon: Icon, accent = 'blue' }) {
  const accents = {
    blue: 'from-blue-500/35 to-blue-700/20 text-blue-300 border-blue-400/35 shadow-[0_10px_24px_-4px_rgba(59,130,246,0.5)]',
    emerald: 'from-emerald-500/35 to-emerald-700/20 text-emerald-300 border-emerald-400/35 shadow-[0_10px_24px_-4px_rgba(16,185,129,0.5)]',
    amber: 'from-amber-500/35 to-amber-700/20 text-amber-300 border-amber-400/35 shadow-[0_10px_24px_-4px_rgba(245,158,11,0.5)]',
    rose: 'from-rose-500/35 to-rose-700/20 text-rose-300 border-rose-400/35 shadow-[0_10px_24px_-4px_rgba(244,63,94,0.5)]',
    indigo: 'from-indigo-500/35 to-indigo-700/20 text-indigo-300 border-indigo-400/35 shadow-[0_10px_24px_-4px_rgba(99,102,241,0.5)]',
    slate: 'from-slate-500/35 to-slate-700/20 text-slate-300 border-slate-400/35 shadow-[0_10px_24px_-4px_rgba(100,116,139,0.4)]',
  };
  return (
    <Tilt3D intensity={10} scale={1.03} className="rounded-2xl card-enter-3d">
      <div className="kpi-3d rounded-2xl p-4 h-full flex items-start justify-between gap-3">
        <div style={{ transform: 'translateZ(16px)' }}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
          <div className="text-2xl font-bold text-white mt-1.5 tracking-tight drop-shadow">{value}</div>
          {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
        </div>
        {Icon && (
          <div className={`icon-3d w-10 h-10 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${accents[accent] || accents.blue}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </Tilt3D>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="inline-flex items-center gap-1 p-1.5 rounded-xl bg-slate-900/80 border border-white/10 shadow-inner overflow-x-auto max-w-full no-print backdrop-blur-lg">
      {tabs.map((t) => {
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
              isActive
                ? 'nav-pill-3d text-white'
                : 'text-slate-400 hover:text-white hover:bg-white/5 hover:-translate-y-0.5'
            }`}
          >
            {t.icon && <t.icon className="w-4 h-4" />}
            {t.label}
            {t.count !== undefined && (
              <span className={`ml-1 text-[11px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'}`}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className={`glass-3d modal-enter-3d rounded-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col`}>
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto text-slate-200">{children}</div>
      </div>
    </div>
  );
}

export function Table({ columns, rows, emptyText = 'No records found.' }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead>
          <tr className="border-b border-white/10 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            {columns.map((c) => (
              <th key={c.key} className={`py-2.5 px-3 whitespace-nowrap ${c.className || ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-slate-300">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-8 text-center text-slate-500 text-sm">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((r, idx) => (
              <tr key={r.id || idx} className="hover:bg-blue-500/[0.08] transition-colors">
                {columns.map((c) => (
                  <td key={c.key} className={`py-2.5 px-3 align-middle ${c.className || ''}`}>
                    {c.render ? c.render(r) : (r[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-bold bg-gradient-to-r from-white via-blue-100 to-cyan-200 bg-clip-text text-transparent tracking-tight">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}
