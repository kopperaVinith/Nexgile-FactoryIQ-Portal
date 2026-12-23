import React, { useEffect, useState } from 'react';
import { Factory, ShieldCheck, ArrowRight, Database, Users, Sparkles, Eye, KeyRound, CheckCircle2 } from 'lucide-react';
import { saveSession } from '../api';
import DigitalTwin3D from './DigitalTwin3D';
import SceneBackdrop3D from './SceneBackdrop3D';
import Tilt3D from './Tilt3D';

export default function LoginView({ onLogin }) {
  const [accounts, setAccounts] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [selectedAcc, setSelectedAcc] = useState(null);
  const [email, setEmail] = useState('elena.vance@nexgile.com');
  const [password, setPassword] = useState('NexCS#2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/demo-accounts')
      .then((r) => r.json())
      .then((list) => {
        setAccounts(list);
        if (list.length) setSelectedAcc(list[0]);
      })
      .catch(() => {});
  }, []);

  async function doLogin(targetEmail, targetPassword) {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      saveSession(data.token, data.user);
      onLogin(data.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const filteredAccounts = filterType === 'all' ? accounts : accounts.filter((a) => a.user_type === filterType);

  return (
    <div className="relative min-h-screen bg-space-3d perspective-grid flex flex-col xl:flex-row text-slate-100 stage-3d">
      <SceneBackdrop3D />
      {/* Left 3D Showcase & Selected Role Policy */}
      <div className="relative z-10 xl:w-5/12 p-7 lg:p-10 flex flex-col justify-between border-b xl:border-b-0 xl:border-r border-white/10">
        <div>
          <div className="flex items-center gap-3">
            <div className="logo-3d w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-[0_10px_28px_-4px_rgba(59,130,246,0.75)] border-t border-white/35">
              <Factory className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-lg font-bold tracking-tight text-white">Nexgile–FactoryIQ</div>
              <div className="text-xs text-cyan-300 font-medium flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Role-Based 3D Manufacturing Portal
              </div>
            </div>
          </div>

          <h1 className="mt-6 text-2xl lg:text-3xl font-bold leading-tight tracking-tight bg-gradient-to-r from-white via-blue-100 to-cyan-200 bg-clip-text text-transparent">
            Strict RBAC &amp; customer-segregated visibility across all 11 portal roles.
          </h1>

          <div className="mt-5">
            <DigitalTwin3D title="Live Interactive 3D Hardware Twin" height={210} />
          </div>

          {selectedAcc && (
            <div className="mt-5 glass-3d rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-cyan-300 uppercase tracking-wider">Selected Role Scope</span>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${selectedAcc.user_type === 'internal' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'}`}>
                  {selectedAcc.user_type === 'internal' ? 'Internal · Cross-Account' : `Customer · ${selectedAcc.customer_name}`}
                </span>
              </div>
              <div className="text-sm font-bold text-white">{selectedAcc.role}</div>
              <div className="text-xs text-slate-300 flex items-start gap-2">
                <Eye className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span><b className="text-white">Can View:</b> {selectedAcc.canView}</span>
              </div>
              <div className="text-xs text-slate-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span><b className="text-white">Can Do:</b> {selectedAcc.canDo}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedAcc.modules?.map((m) => (
                  <span key={m} className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-white/10 uppercase">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-cyan-400" /> Enforced API + UI RBAC</span>
          <span className="inline-flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-emerald-400" /> SQLite Scrypt Auth</span>
        </div>
      </div>

      {/* Right Auth Form + 11 Role Directory */}
      <div className="relative z-10 flex-1 p-6 lg:p-10 flex items-center justify-center">
        <div className="w-full max-w-2xl glass-3d rounded-3xl p-6 lg:p-8 card-enter-3d">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-white">Role-Based Sign In</h2>
              <p className="text-xs text-slate-400 mt-0.5">Select any role below to inspect credentials &amp; permissions, or sign in directly.</p>
            </div>
          </div>

          <form
            className="mt-5 grid sm:grid-cols-5 gap-3 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(email, password);
            }}
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Role Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="btn-3d-primary py-2 px-4 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-1.5 disabled:opacity-60 h-[38px]"
            >
              {loading ? '…' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {error && <div className="mt-3 text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl p-2.5">{error}</div>}

          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 uppercase tracking-wider">
                <Users className="w-3.5 h-3.5 text-cyan-400" />
                Role Credentials Directory ({filteredAccounts.length} Roles)
              </div>
              <div className="inline-flex rounded-lg bg-slate-900/80 border border-white/10 p-0.5 text-[11px]">
                {['all', 'internal', 'customer'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`px-2.5 py-1 rounded-md capitalize ${filterType === t ? 'nav-pill-3d text-white' : 'text-slate-400 hover:text-white'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
              {filteredAccounts.map((acc) => {
                const active = selectedAcc?.id === acc.id;
                return (
                  <Tilt3D key={acc.id} intensity={6} scale={1.02} className="rounded-xl">
                    <div
                      onClick={() => {
                        setSelectedAcc(acc);
                        setEmail(acc.email);
                        setPassword(acc.demo_password);
                      }}
                      className={`kpi-3d cursor-pointer text-left p-3 rounded-xl h-full transition-all ${active ? 'ring-2 ring-cyan-400/70' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{acc.role.replace(/^(Internal|Customer): /, '')}</span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${acc.user_type === 'internal' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'}`}>
                          {acc.user_type === 'internal' ? 'Internal' : 'Customer'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5 truncate">{acc.name} · <span className="text-cyan-300/90">{acc.customer_name || 'All Accounts'}</span></div>
                      <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[10px]">
                        <div className="font-mono text-slate-400 truncate">
                          <div>{acc.email}</div>
                          <div className="text-amber-300/90 inline-flex items-center gap-1"><KeyRound className="w-2.5 h-2.5" /> {acc.demo_password}</div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAcc(acc);
                            setEmail(acc.email);
                            setPassword(acc.demo_password);
                            doLogin(acc.email, acc.demo_password);
                          }}
                          className="btn-3d-primary px-2.5 py-1 rounded-lg text-[10px] font-semibold text-white shrink-0"
                        >
                          Login
                        </button>
                      </div>
                    </div>
                  </Tilt3D>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
