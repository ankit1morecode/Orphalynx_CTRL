import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  Activity, ArrowRight, BookOpen, Boxes, ChevronDown, ChevronRight, CircleHelp, Database, FlaskConical, GitBranch, GitMerge,
  LayoutDashboard, LockKeyhole, LogOut, Menu, Network, PlugZap, Radio, RadioTower, RefreshCw, Settings2, Shield, ShieldAlert,
  ShieldCheck, Siren, SquareTerminal, X,
} from 'lucide-react';
import { api } from './api.js';
import { AnalyticsPage, LedgerPage, RequestsPage, SettingsPage } from './audit.jsx';
import { deviceName } from './device-names.js';
import { LiveHardwarePage } from './live-hardware.jsx';
import { NetworkPage, Overview } from './overview.jsx';
import { Badge, Brand, Notice, Updated, pretty } from './ui.jsx';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from './ui/dropdown-menu.jsx';
import {
  AuthorityPage, ContinuityPage, DeceptionPage, EvidencePage, IncidentsPage, MigrationPage,
  NodesPage, QuarantinePage, RecoveryPage,
} from './workflows.jsx';
import './theme.css';

const ledgerRoles = ['AUDITOR', 'ADMINISTRATOR'];
const requestRoles = ['OPERATOR', 'ADMINISTRATOR'];
const groups = [
  ['Monitor', [
    ['/', 'Overview', LayoutDashboard, Overview, 'System health, device connectivity and incident activity.'],
    ['/live', 'Live hardware', RadioTower, LiveHardwarePage, 'Readings and device freshness from the MQTT gateway.'],
    ['/topology', 'Network topology', Network, NetworkPage, 'Controller, gateway and peer connectivity.'],
    ['/nodes', 'Node management', Boxes, NodesPage, 'Device inventory, assigned roles and latest telemetry.'],
    ['/authority', 'Trust & authority', ShieldCheck, AuthorityPage, 'Trust, scope and authority epoch.'],
  ]],
  ['Respond', [
    ['/incidents', 'Threat intelligence', Siren, IncidentsPage, 'Investigate synthetic detections and trace supporting evidence.'],
    ['/evidence', 'Evidence correlation', GitBranch, EvidencePage, 'Compare original and relayed observations.'],
    ['/migration', 'Role migration', GitMerge, MigrationPage, 'Follow a defensive responsibility handover.'],
    ['/continuity', 'Autonomous continuity', Radio, ContinuityPage, 'Review controller availability, corroboration and reconciliation.'],
    ['/deception', 'Deception monitoring', FlaskConical, DeceptionPage, 'Review synthetic decoy activity and evidence.'],
    ['/quarantine', 'Quarantine', LockKeyhole, QuarantinePage, 'Follow isolation from request through independent verification.'],
    ['/recovery', 'Recovery', RefreshCw, RecoveryPage, 'Track rehabilitation and reintegration eligibility.'],
    ['/requests', 'My requests', SquareTerminal, RequestsPage, 'Review acknowledgements and outcomes for your demo requests.', requestRoles],
  ]],
  ['Review', [
    ['/ledger', 'Event ledger', BookOpen, LedgerPage, 'Search and export synthetic and operator-request records.', ledgerRoles],
    ['/analytics', 'Analytics', Activity, AnalyticsPage, 'Explore synthetic telemetry and measurement availability.'],
    ['/settings', 'Settings', Settings2, SettingsPage, 'Account access, display preferences and connection status.'],
  ]],
];

function Login({ onLogin, initialError }) {
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { user } = await api('/login', { method: 'POST', body: data });
      onLogin(user);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-screen">
    <div className="login-illustration" aria-hidden="true"><div /><div /><div /><Shield size={108} strokeWidth={0.85} /></div>
    <section className="panel login-card">
      <div className="login-brand"><Brand /><Badge dot={false} tone="amber">DEMO</Badge></div>
      <div className="login-title"><h1>Sign in to your console</h1><p>Use your assigned account to access the demo environment.</p></div>
      {error && <Notice tone="error">{error}</Notice>}
      <form className="login-form" onSubmit={submit}>
        <label>Username<input name="username" required autoComplete="username" maxLength={40} placeholder="Your username" autoFocus /></label>
        <label>Password<input name="password" required type="password" autoComplete="current-password" maxLength={128} placeholder="Your password" /></label>
        <button className="button primary" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
      </form>
      <div className="login-footer"><PlugZap size={15} /> Synthetic data · Live MQTT disabled</div>
    </section>
  </main>;
}

function RequestDialog({ selection, onClose, onSubmit }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [requestKey] = useState(() => crypto.randomUUID());
  useEffect(() => { dialog.current.showModal(); }, []);
  async function confirm(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get('reason');
    setBusy(true);
    setError('');
    try {
      const { request } = await api('/requests', { method: 'POST', body: { requestKey, action: selection.action, target: selection.target, reason } });
      onSubmit(request.id);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  }
  return <dialog className="request-dialog" ref={dialog} aria-labelledby="request-title" onCancel={(event) => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <div className="dialog-head"><Badge tone="amber" dot={false}>DEMO</Badge>
      <button className="icon-button" type="button" disabled={busy} aria-label="Close dialog" onClick={onClose}><X size={18} /></button></div>
    <h2 id="request-title">{selection.label}</h2>
    <p>Target <strong className="mono">{selection.target}</strong>. This request runs in the simulator under the demo access policy.</p>
    {error && <Notice tone="error">{error}</Notice>}
    <form className="login-form" onSubmit={confirm}>
      <label>Reason<textarea name="reason" required minLength={5} maxLength={240} rows={3} autoFocus placeholder="Explain why you are submitting this request" /></label>
      <div className="actions dialog-actions">
        <button className="button secondary" type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="button primary" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit demo request'}</button>
      </div>
    </form>
  </dialog>;
}

function Console({ user, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [options, setOptions] = useState([]);
  const [selection, setSelection] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [compact, setCompact] = useState(() => localStorage.getItem('orx-compact') === 'yes');
  const accessible = groups.map(([name, links]) => [name, links.filter((item) => !item[5] || item[5].includes(user.role))]);
  const pages = accessible.flatMap(([, links]) => links);
  const current = pages.find(([path]) => path === location.pathname) ?? pages[0];
  const [, title, , , description] = current;
  const hardwarePage = current[0] === '/live';
  const brokerConnection = data?.live?.connection ?? 'Connecting';

  useEffect(() => {
    document.title = `${title} | Orphalynx.CTRL`;
  }, [title]);
  useEffect(() => {
    localStorage.setItem('orx-compact', compact ? 'yes' : 'no');
  }, [compact]);
  useEffect(() => {
    const controller = new AbortController();
    let timer;
    const update = async () => {
      try {
        const snapshot = await api('/snapshot', { signal: controller.signal });
        setData({
          ...snapshot,
          nodes: snapshot.nodes.map((node) => ({ ...node, name: deviceName(node.id, node.name) })),
        });
        setError('');
      } catch (reason) {
        if (controller.signal.aborted) return;
        if (reason.status === 401) return onLogout();
        setError(reason.message);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(update, 7000);
      }
    };
    update();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [onLogout, refresh]);
  useEffect(() => {
    const controller = new AbortController();
    api('/request-options', { signal: controller.signal }).then((result) => setOptions(result.options)).catch((reason) => {
      if (!controller.signal.aborted && reason.status === 401) onLogout();
    });
    return () => controller.abort();
  }, [onLogout]);

  async function signOut() {
    try {
      await api('/logout', { method: 'POST' });
      onLogout();
    } catch (reason) {
      if (reason.status === 401) onLogout();
      else setError(reason.message);
    }
  }
  const work = { options, open: (option, target) => setSelection({ ...option, target }) };
  return <div className={`app-shell ${compact ? 'compact-tables' : ''}`}>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {navOpen && <button type="button" className="mobile-overlay" onClick={() => setNavOpen(false)} aria-label="Close navigation" />}
    <aside className={`sidebar ${navOpen ? 'sidebar-open' : ''}`}>
      <Link className="sidebar-brand" to="/" onClick={() => setNavOpen(false)} aria-label="Orphalynx CTRL overview"><Brand /></Link>
      <nav aria-label="Main navigation">
        {accessible.map(([group, links]) => <div className="nav-group" key={group}>
          <h2>{group}</h2>{links.map(([path, label, Icon]) => <NavLink end to={path} key={path} onClick={() => setNavOpen(false)}>
            <Icon size={16} strokeWidth={1.7} aria-hidden="true" /><span>{label}</span>
          </NavLink>)}
        </div>)}
      </nav>
      <div className="sidebar-footer"><span className="environment-icon"><Database size={16} /></span><div><strong>{hardwarePage ? 'Hardware telemetry' : 'Demo environment'}</strong><small>MQTT {brokerConnection.toLowerCase()}</small></div></div>
    </aside>
    <div className="main-area">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="icon-button mobile-toggle" aria-label="Open navigation" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}><Menu size={21} /></button>
          <span className="breadcrumb-root">Workspace</span><ChevronRight className="breadcrumb-separator" size={14} aria-hidden="true" /><strong>{title}</strong>
        </div>
        <div className="topbar-right">
          <Badge dot={false} tone={hardwarePage ? 'blue' : 'amber'}>{hardwarePage ? 'HARDWARE' : 'DEMO'}</Badge>
          <span className="topbar-broker"><PlugZap size={15} aria-hidden="true" /> MQTT {brokerConnection.toLowerCase()}</span>
          <DropdownMenu>
            <DropdownMenuTrigger className="account-trigger" aria-label="Account menu">
              <span className="avatar" aria-hidden="true">{user.username.slice(0, 2).toUpperCase()}</span>
              <span className="account-copy"><strong>{user.username}</strong><small>{pretty(user.role)}</small></span>
              <ChevronDown className="account-chevron" size={14} aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="account-menu" align="end" sideOffset={8} collisionPadding={12}>
              <DropdownMenuLabel className="account-menu-label">
                <strong>{user.username}</strong><small>{pretty(user.role)}</small>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="account-menu-separator" />
              <DropdownMenuItem asChild>
                <Link to="/settings"><Settings2 size={16} aria-hidden="true" />Settings</Link>
              </DropdownMenuItem>
              <DropdownMenuItem className="account-sign-out" onSelect={signOut}>
                <LogOut size={16} aria-hidden="true" />Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <main id="main-content" className="content">
        <div className="page-heading">
          <div><h1>{title}</h1><p>{description}</p></div>
          <div className="page-actions">
            {data && !hardwarePage && <Updated data={data} />}
            <button type="button" className="icon-button refresh-button" aria-label="Refresh data" title="Refresh data" onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={16} /></button>
          </div>
        </div>
        {error && <Notice tone="error">{data ? 'Data may be stale. ' : ''}{error}</Notice>}
        {!data && !error && <p className="muted" role="status">Loading demo telemetry…</p>}
        {data && <>
          {!hardwarePage && <div className="demo-banner"><FlaskConical size={16} aria-hidden="true" /><div><strong>Demo mode</strong><span>Synthetic telemetry and simulated outcomes</span></div>
            <span className="demo-state"><ShieldAlert size={15} aria-hidden="true" /> {error ? 'Status stale' : data.state}</span></div>}
          <Routes>
            {pages.map(([path, , , Page]) => <Route key={path} path={path} element={<Page data={data} work={work} user={user} compact={compact} setCompact={setCompact} refresh={refresh} />} />)}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </>}
      </main>
    </div>
    {selection && <RequestDialog selection={selection} onClose={() => setSelection(null)} onSubmit={(id) => {
      setSelection(null);
      navigate(`/requests?command=${id}`);
    }} />}
  </div>;
}

function App() {
  const [user, setUser] = useState(undefined);
  const [initialError, setInitialError] = useState('');
  const onLogout = useCallback(() => setUser(null), []);
  useEffect(() => {
    const controller = new AbortController();
    api('/me', { signal: controller.signal }).then((result) => setUser(result.user)).catch((error) => {
      if (controller.signal.aborted) return;
      if (error.status !== 401) setInitialError(error.message);
      setUser(null);
    });
    return () => controller.abort();
  }, []);
  if (user === undefined) return <main className="login-screen"><p className="muted" role="status"><CircleHelp size={16} /> Loading console…</p></main>;
  if (!user) return <Login onLogin={setUser} initialError={initialError} />;
  return <Console user={user} onLogout={onLogout} />;
}

createRoot(document.getElementById('root')).render(<StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>);
