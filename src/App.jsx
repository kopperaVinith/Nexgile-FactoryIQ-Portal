import React, { useEffect, useState, useRef } from 'react';
import {
  LayoutDashboard, FolderKanban, Factory, ShieldCheck, Truck, Wrench,
  MessageSquare, BarChart3, Search, Bell, LogOut, Menu, X, Database, Check, Shield, Eye, CheckCircle2
} from 'lucide-react';
import { apiFetch, clearSession, getSavedUser, getToken, hasModule } from './api';
import LoginView from './components/LoginView';
import DashboardView from './views/DashboardView';
import ProgramsView from './views/ProgramsView';
import ProductionView from './views/ProductionView';
import QualityView from './views/QualityView';
import SupplyChainView from './views/SupplyChainView';
import AfterSalesView from './views/AfterSalesView';
import CollaborationView from './views/CollaborationView';
import AnalyticsView from './views/AnalyticsView';
import { Badge, Modal } from './components/ui';
import SceneBackdrop3D from './components/SceneBackdrop3D';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'programs', label: 'Programs & NPI', icon: FolderKanban },
  { id: 'production', label: 'Production', icon: Factory },
  { id: 'quality', label: 'Quality & Compliance', icon: ShieldCheck },
  { id: 'supply-chain', label: 'Supply Chain', icon: Truck },
  { id: 'after-sales', label: 'After-Sales (RMA)', icon: Wrench },
  { id: 'collaboration', label: 'Docs & Collaboration', icon: MessageSquare },
  { id: 'analytics', label: 'Reports & Integrations', icon: BarChart3 },
];

export default function App() {
  const [user, setUser] = useState(() => (getToken() ? getSavedUser() : null));
  const [activeNav, setActiveNav] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer;
    const onToast = (e) => {
      setToast(e.detail);
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 2800);
    };
    window.addEventListener('fiq:toast', onToast);
    return () => {
      window.removeEventListener('fiq:toast', onToast);
      clearTimeout(timer);
    };
  }, []);

  // Sync user permissions from backend on load
  useEffect(() => {
    if (!user) return;
    apiFetch('/api/auth/me').then((fresh) => {
      setUser((prev) => ({ ...prev, ...fresh }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!hasModule(user, activeNav)) {
      setActiveNav(user.modules?.[0] || 'dashboard');
    }
    apiFetch('/api/notifications').then(setNotifications).catch(() => {});
  }, [user, activeNav]);

  useEffect(() => {
    if (!user || !searchTerm.trim()) {
      setSearchResults([]);
      return;
    }
    const t = setTimeout(() => {
      apiFetch(`/api/search?q=${encodeURIComponent(searchTerm)}`)
        .then((res) => {
          setSearchResults(res.results || []);
          setShowSearch(true);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [searchTerm, user]);

  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearch(false);
      }
    }
    function handleKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setShowSearch(false);
        setShowNotifs(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  if (!user) {
    return <LoginView onLogin={(u) => { setUser(u); setActiveNav('dashboard'); }} />;
  }

  const permittedNav = NAV_ITEMS.filter((item) => hasModule(user, item.id));
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markAllRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  }

  function logout() {
    clearSession();
    setUser(null);
    setActiveNav('dashboard');
  }

  function renderView() {
    switch (activeNav) {
      case 'dashboard': return <DashboardView user={user} onNavigate={setActiveNav} />;
      case 'programs': return <ProgramsView user={user} />;
      case 'production': return <ProductionView user={user} />;
      case 'quality': return <QualityView user={user} />;
      case 'supply-chain': return <SupplyChainView user={user} />;
      case 'after-sales': return <AfterSalesView user={user} />;
      case 'collaboration': return <CollaborationView user={user} />;
      case 'analytics': return <AnalyticsView user={user} />;
      default: return <DashboardView user={user} onNavigate={setActiveNav} />;
    }
  }

  return (
    <div className="relative min-h-screen flex bg-space-3d perspective-grid text-slate-100 stage-3d">
      <SceneBackdrop3D />
      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* 3D Frosted Obsidian Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-slate-950/80 backdrop-blur-2xl border-r border-white/10 shadow-[12px_0_40px_rgba(0,0,0,0.65)] flex flex-col transition-transform duration-200 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="logo-3d w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-[0_8px_22px_-4px_rgba(59,130,246,0.75)] border-t border-white/35">
              <Factory className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight tracking-tight">Nexgile–FactoryIQ</div>
              <div className="text-[10px] text-cyan-300 font-medium">3D RBAC Control Tower</div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Permitted Modules ({permittedNav.length})
          </div>
          {permittedNav.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveNav(item.id);
                  setSidebarOpen(false);
                }}
                className={`nav-item-3d w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                  active
                    ? 'nav-pill-3d text-white'
                    : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-emerald-400 mb-3">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
            <Database className="w-3.5 h-3.5" />
            <span>SQLite RBAC Active</span>
          </div>
          <button
            onClick={() => setShowRoleModal(true)}
            className="w-full text-left p-3 rounded-xl glass-3d mb-2.5 hover:border-cyan-400/40 transition-colors"
          >
            <div className="text-xs font-semibold text-white truncate">{user.name}</div>
            <div className="text-[11px] text-slate-300 truncate">{user.role}</div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-500/20 text-cyan-300 border border-blue-400/30 truncate">
                {user.user_type === 'internal' ? 'All Accounts' : user.customer_name}
              </span>
              <span className="text-[10px] text-slate-400 underline shrink-0">Policy</span>
            </div>
          </button>
          <button
            onClick={logout}
            className="btn-3d-ghost w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-medium"
          >
            <LogOut className="w-3.5 h-3.5" /> Switch Role / Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-slate-950/70 backdrop-blur-xl border-b border-white/10 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 text-slate-300">
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative flex-1" ref={searchRef}>
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => searchResults.length > 0 && setShowSearch(true)}
                placeholder="Role-scoped search: projects, docs, NCRs, parts… (Ctrl+K)"
                className="w-full pl-10 pr-16 py-2 text-sm rounded-xl border border-white/10 bg-slate-900/75 text-white focus:border-blue-400/60 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <kbd className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-800/90 border border-white/10 rounded">
                Ctrl+K
              </kbd>
              {showSearch && (
                <div className="absolute left-0 right-0 mt-2 glass-3d rounded-2xl max-h-80 overflow-y-auto z-50">
                  {searchResults.length === 0 ? (
                    <div className="p-4 text-xs text-slate-400 text-center">No permitted matches for "{searchTerm}"</div>
                  ) : (
                    searchResults.map((r, i) => (
                      <button
                        key={`${r.id}-${i}`}
                        onClick={() => {
                          setActiveNav(r.module);
                          setShowSearch(false);
                          setSearchTerm('');
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-blue-500/10 border-b border-white/10 last:border-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{r.id} — {r.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{r.meta}</div>
                        </div>
                        <Badge tone="blue">{r.type}</Badge>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowRoleModal(true)}
              className="hidden md:inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-slate-900/80 border border-white/15 hover:border-cyan-400/40 text-slate-200 transition-colors"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span>{user.role}</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2 rounded-xl hover:bg-white/10 text-slate-300 border border-white/10 bg-slate-900/60"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow-[0_0_10px_#f43f5e]">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 glass-3d rounded-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Alerts &amp; Notifications</span>
                    <button onClick={markAllRead} className="text-[11px] text-cyan-300 hover:underline inline-flex items-center gap-1">
                      <Check className="w-3 h-3" /> Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/10">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-400 text-center">All caught up!</div>
                    ) : notifications.map((n) => (
                      <div key={n.id} className={`p-3 ${n.is_read ? 'opacity-55' : 'bg-blue-500/10'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone={n.severity === 'critical' ? 'rose' : n.severity === 'warning' ? 'amber' : 'blue'}>{n.type}</Badge>
                          <span className="text-[10px] text-slate-400">{n.created_at?.slice(0, 10)}</span>
                        </div>
                        <div className="text-xs font-semibold text-white mt-1">{n.title}</div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{n.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="relative z-10 flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <div key={activeNav} className="page-enter-3d">
            {renderView()}
          </div>
        </main>
      </div>

      {/* Role Policy & Permissions Inspector Modal */}
      <Modal open={showRoleModal} onClose={() => setShowRoleModal(false)} title="Active Role Access & Permissions">
        <div className="space-y-4 text-sm">
          <div className="p-3.5 rounded-xl bg-slate-900/75 border border-white/10">
            <div className="text-xs text-cyan-300 font-semibold uppercase tracking-wider">{user.user_type} Role</div>
            <div className="text-base font-bold text-white mt-0.5">{user.role}</div>
            <div className="text-xs text-slate-400 mt-0.5">{user.name} · {user.email} · Scope: {user.customer_name}</div>
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5"><Eye className="w-4 h-4 text-cyan-400" /> What You Can View</div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/50 p-3 rounded-xl border border-white/10">{user.canView}</p>
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold text-white flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> What You Can Do</div>
            <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/50 p-3 rounded-xl border border-white/10">{user.canDo}</p>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">Enforced Capabilities ({user.capabilities?.length || 0})</div>
            <div className="flex flex-wrap gap-1.5">
              {user.capabilities?.map((cap) => (
                <span key={cap} className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-blue-500/15 text-cyan-300 border border-blue-400/25">
                  {cap}
                </span>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* 3D Floating Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] modal-enter-3d px-4 py-2.5 rounded-xl backdrop-blur-xl border shadow-[0_18px_40px_rgba(0,0,0,0.75)] text-xs font-semibold flex items-center gap-2 ${
            toast.tone === 'error'
              ? 'bg-rose-950/90 border-rose-400/50 text-rose-200'
              : 'bg-slate-900/90 border-cyan-400/50 text-cyan-200'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${toast.tone === 'error' ? 'bg-rose-400' : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'}`} />
          {toast.text}
        </div>
      )}
    </div>
  );
}
