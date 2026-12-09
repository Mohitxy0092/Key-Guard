import React, { useCallback, useEffect, useState } from 'react';
import { Activity, BarChart3, Bell, ChevronDown, ClipboardList, Fingerprint, LayoutDashboard, LockKeyhole, LogOut, Menu, Settings as SettingsIcon, Shield, ShieldCheck, Users, X } from 'lucide-react';
import { api } from './lib/api';
import AuthScreen from './components/AuthScreen';
import Enrollment from './components/Enrollment';
import Monitoring from './components/Monitoring';
import Overview from './components/AgentvetOverview';
import Evaluation from './components/Evaluation';
import ActivityLog from './components/ActivityLog';
import Settings from './components/Settings';
import Admin from './components/Admin';
import { ENROLLMENT_TEXT } from './lib/constants';
import { Button, ErrorNote } from './components/Shared';

const NAV = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'enroll', label: 'Enrollment', icon: Fingerprint },
  { key: 'monitor', label: 'Live monitoring', icon: Activity },
  { key: 'evaluation', label: 'Evaluation lab', icon: BarChart3 },
  { key: 'activity', label: 'Activity log', icon: ClipboardList },
  { key: 'settings', label: 'Privacy & settings', icon: SettingsIcon }
];
const pageTitles = Object.fromEntries([...NAV, { key: 'admin', label: 'Administrator' }].map(x => [x.key, x.label]));

function StepUpDialog({ onVerified, onLogout }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async e => {
    e.preventDefault(); setLoading(true); setError('');
    try { await api('/auth/verify', { method: 'POST', body: { password } }); onVerified(); }
    catch(e) { setError(e.message); if(e.status === 401 && e.message.includes('session')) onLogout('Session expired.'); }
    finally {setLoading(false);}
  };
  return <div className="modal-backdrop" role="presentation"><div role="dialog" aria-modal="true" aria-labelledby="verify-title" className="verify-card"><div className="verify-icon"><LockKeyhole size={27}/></div>
    <span className="eyebrow">STEP-UP AUTHENTICATION</span><h2 id="verify-title">Verify it's still you</h2><p>Typing behavior differed from your enrolled pattern. Re-enter your account password to continue. This is a demonstration of a risk-based policy.</p>
    <form onSubmit={submit}><label className="field">Account password<input autoFocus type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Enter your password"/></label><ErrorNote error={error}/><Button className="btn-full" loading={loading} type="submit">Verify identity <ShieldCheck size={16}/></Button></form>
    <button className="modal-logout" type="button" onClick={() => onLogout('You signed out from re-verification.')}>Sign out instead</button>
  </div></div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [page, setPage] = useState('overview');
  const [profile, setProfile] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [stepUp, setStepUp] = useState(false);
  const [appError, setAppError] = useState('');
  const [notice, setNotice] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload(v => v + 1), []);
  const signOutLocal = useCallback((message = '') => {
    setUser(null); setProfile(null); setDashboard(null); setStepUp(false);
    setPage('overview'); setNotice(message); setMenuOpen(false);
  }, []);
  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* A revoked session is already logged out. */ }
    signOutLocal('You have been signed out.');
  };
  useEffect(() => {
    api('/auth/me').then(data => {setUser(data.user); setStepUp(Boolean(data.session.stepUpRequired));})
      .catch(() => {}).finally(() => setAuthLoading(false));
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      try {
        const p = await api('/profile');
        if (active) setProfile(p);
        const d = await api('/dashboard');
        if (active) setDashboard(d);
      } catch(e) {
        if (!active) return;
        if(e.status === 428) setStepUp(true);
        else if(e.status === 401) signOutLocal('Session expired; please sign in again.');
        else setAppError(e.message);
      }
    };
    void load();
    return () => {active = false;};
  }, [user?.id, reload, stepUp, signOutLocal]);
  const changePage = next => {setPage(next); setMenuOpen(false); setAppError('');};
  if (authLoading) return <div className="boot-screen"><div className="brand brand-large"><span className="brand-symbol"><Fingerprint size={26}/></span> KeyGuard</div><p>Loading your security workspace…</p></div>;
  if (!user) return <><AuthScreen onAuth={next => {setUser(next); setNotice(''); setAppError(''); setPage('overview');}}/>{notice && <div role="status" className="signedout-message">{notice}</div>}</>;
  const NavButton = ({ item }) => <button type="button" className={`nav-link ${page === item.key ? 'nav-active' : ''}`} onClick={() => changePage(item.key)}><item.icon size={19}/><span>{item.label}</span>{page === item.key && <span className="nav-active-dot"/>}</button>;
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}><div className="sidebar-top"><div className="brand"><span className="brand-symbol"><Fingerprint size={23}/></span><span>Key<span className="brand-accent">Guard</span></span></div><button className="close-mobile" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={22}/></button></div>
      <div className="sidebar-inner"><div className="nav-label">WORKSPACE</div><nav aria-label="Main navigation">{NAV.slice(0, 4).map(item => <NavButton key={item.key} item={item}/>)}</nav>
        <div className="nav-label nav-label-spaced">MANAGEMENT</div><nav aria-label="Management navigation">{NAV.slice(4).map(item => <NavButton key={item.key} item={item}/>)}{user.role === 'admin' && <NavButton item={{ key: 'admin', label: 'Administrator', icon: Users }}/>}</nav>
      </div><div className="sidebar-bottom"><div className="sidebar-protection"><ShieldCheck size={22}/><div><strong>Protection layer</strong><small>{profile?.enrolled ? 'Profile activated' : 'Enrollment needed'}</small></div><span className={`tiny-circle ${profile?.enrolled ? 'circle-good' : ''}`}/></div>
        <button className="sidebar-account" onClick={logout}><span className="avatar">{user.name[0].toUpperCase()}</span><span className="sidebar-account-name"><strong>{user.name}</strong><small>{user.email}</small></span><LogOut size={18}/></button></div>
    </aside>
    {menuOpen && <button aria-label="Close menu" className="mobile-overlay" onClick={() => setMenuOpen(false)}/>}
    <div className="main-shell"><header className="topbar"><div className="topbar-left"><button aria-label="Open navigation" className="open-menu" onClick={() => setMenuOpen(true)}><Menu size={23}/></button><span className="topbar-breadcrumb">Workspace <span>/</span> <strong>{pageTitles[page]}</strong></span></div><div className="topbar-right"><div className="connection-status"><span/> System operational</div><span className="topbar-divider"/><button className="topbar-profile" onClick={() => changePage('settings')}><span className="avatar avatar-small">{user.name[0].toUpperCase()}</span><ChevronDown size={15}/></button></div></header>
      <main className="content-area">
  {appError && <ErrorNote error={appError} />}
        {page === 'overview' && <Overview user={user} dashboard={dashboard} profile={profile} goEnroll={() => changePage('enroll')} goMonitor={() => changePage('monitor')}/>}
        {page === 'enroll' && <Enrollment profile={profile} onProfile={refresh} goMonitor={() => changePage('monitor')} onStepUp={() => setStepUp(true)}/>}
        {page === 'monitor' && (
          <Monitoring
            profile={profile}
            userId={user._id || user.id}
            enrollmentPhrase={ENROLLMENT_TEXT}
            onRefresh={refresh}
            onStepUp={() => setStepUp(true)}
            onLogout={signOutLocal}
            goEnroll={() => changePage('enroll')}
          />
        )}
        {page === 'evaluation' && <Evaluation profile={profile} onStepUp={() => setStepUp(true)}/>}
        {page === 'activity' && <ActivityLog dashboard={dashboard}/>}
        {page === 'settings' && <Settings profile={profile} onReset={refresh} onStepUp={() => setStepUp(true)}/>}
        {page === 'admin' && user.role === 'admin' && <Admin onStepUp={() => setStepUp(true)}/>}
        <footer className="content-footer"><span><Shield size={14}/> KeyGuard v1.0 — Continuous authentication research prototype</span><span>© 2026 Key Guard. All rights reserved.</span></footer>
      </main>
    </div>
    {stepUp && <StepUpDialog onVerified={() => {setStepUp(false); refresh();}} onLogout={signOutLocal}/>}
  </div>;
}
