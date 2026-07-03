import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useData } from '../state/DataContext';
import { useAuth } from '../state/AuthContext';
import { Field, Modal } from './ui';
import {
  IconDashboard, IconTable, IconVendors, IconReport, IconHistory, IconMenu, IconClose, IconPlus,
} from './icons';

const NAV = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, end: true },
  { to: '/tracker', label: 'Tracker', icon: IconTable },
  { to: '/vendors', label: 'Vendors', icon: IconVendors },
  { to: '/reports', label: 'Reports', icon: IconReport },
  { to: '/history', label: 'History', icon: IconHistory },
];

function currentTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  const match = NAV.find((n) => n.to !== '/' && pathname.startsWith(n.to));
  return match?.label ?? 'Dashboard';
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-sm">RL</div>
      <div className="leading-tight">
        <p className="text-sm font-semibold text-white">Financial Tracker</p>
        <p className="text-[11px] text-slate-400">Project cash</p>
      </div>
    </div>
  );
}

function NavItems({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex-1 space-y-1 px-3 py-4">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) =>
            `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-sidebar-hover hover:text-slate-100'
            }`}
        >
          {({ isActive }) => (
            <>
              <span className={isActive ? 'text-brand' : 'text-slate-500 group-hover:text-slate-300'}><Icon /></span>
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarFooter() {
  const { mode } = useData();
  const { enabled, email, signOut } = useAuth();
  return (
    <div className="space-y-3 border-t border-white/5 p-4">
      {enabled ? (
        <>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Signed in</p>
            <p className="truncate text-sm text-slate-300">{email}</p>
          </div>
          <button
            className="w-full rounded-lg bg-white/5 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/10"
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </>
      ) : (
        <span className="chip bg-amber-50 text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Demo · local (mode: {mode})
        </span>
      )}
    </div>
  );
}

function ProjectSwitcher() {
  const { projects, selectedProjectId, selectProject, addProject } = useData();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErr('Enter a project name.'); return; }
    setBusy(true); setErr(null);
    try { await addProject({ name: name.trim(), sort_order: projects.length }); setOpen(false); setName(''); }
    catch (ex) { setErr(ex instanceof Error ? ex.message : String(ex)); }
    finally { setBusy(false); }
  };

  return (
    <div className="flex items-center gap-2">
      <select
        className="max-w-[10rem] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-800 shadow-sm outline-none focus:border-brand sm:max-w-xs"
        value={selectedProjectId ?? ''}
        onChange={(e) => selectProject(e.target.value)}
      >
        {projects.length === 0 && <option value="">No projects</option>}
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button className="btn-secondary !px-2 !py-1.5" title="New project" onClick={() => setOpen(true)}><IconPlus /></button>

      <Modal open={open} onClose={() => setOpen(false)} title="New project">
        <form onSubmit={create} className="space-y-3">
          <Field label="Project name" hint="e.g. 55m RoRo-LCT, or another vessel/project.">
            <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {err && <p className="text-sm text-red-600">{err}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function Layout() {
  const { error } = useData();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar lg:flex">
        <div className="flex h-16 items-center border-b border-white/5 px-5"><Brand /></div>
        <NavItems />
        <SidebarFooter />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/50" />
          <div className="absolute left-0 top-0 flex h-full w-64 flex-col bg-sidebar" onClick={(e) => e.stopPropagation()}>
            <div className="flex h-16 items-center justify-between border-b border-white/5 px-5">
              <Brand />
              <button className="text-slate-400 hover:text-white" onClick={() => setOpen(false)} aria-label="Close menu"><IconClose /></button>
            </div>
            <NavItems onNavigate={() => setOpen(false)} />
            <SidebarFooter />
          </div>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><IconMenu /></button>
          <h1 className="text-base font-semibold text-slate-900">{currentTitle(pathname)}</h1>
          <div className="ml-auto"><ProjectSwitcher /></div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <strong>Data error:</strong> {error}
            </div>
          )}
          <Outlet />
        </main>

        <footer className="mx-auto w-full max-w-7xl px-4 py-6 text-center text-xs text-slate-400 lg:px-8">
          Financial Tracker · figures sourced from the project tracker sheet
        </footer>
      </div>
    </div>
  );
}
