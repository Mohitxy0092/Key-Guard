import React, { useState } from 'react';
import { Activity, ArrowRight, Fingerprint, LockKeyhole, Shield, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { Button, ErrorNote } from './Shared';

export default function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';
  const submit = async (event) => {
    event.preventDefault(); setError(''); setLoading(true);
    try {
      const data = await api(isRegister ? '/auth/register' : '/auth/login', {
        method: 'POST', body: { ...(isRegister ? { name } : {}), email, password }
      });
      onAuth(data.user);
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };
  return <div className="auth-shell">
    <div className="auth-feature">
      <div className="brand brand-large"><span className="brand-symbol"><Fingerprint size={24}/></span><span>Key<span className="brand-accent">Guard</span></span></div>
      <div className="auth-hero"><div className="hero-tag"><Sparkles size={14}/> BEYOND PASSWORDS</div>
        <h1>Your identity is more than <em>a login.</em></h1>
        <p>Continuous authentication that learns your unique typing rhythm and helps protect every moment of your session.</p>
        <div className="hero-features"><div><ShieldCheck size={18}/> Risk-aware session protection</div><div><Activity size={18}/> Real-time behavior insights</div><div><LockKeyhole size={18}/> Privacy-first by design</div></div>
      </div>
      <div className="auth-feature-footer"><span className="mini-pulse"/> MERN • Statistical biometrics • Explainable decisions</div>
    </div>
    <div className="auth-right"><div className="auth-card"><div className="auth-card-icon"><Shield size={22}/></div>
      <div className="eyebrow">SECURE ACCESS</div>
      <h2>{isRegister ? 'Create your account' : 'Welcome back'}</h2>
      <p className="auth-sub">{isRegister ? 'Start protecting your sessions with behavioral insights.' : 'Sign in to your personal security workspace.'}</p>
      <form onSubmit={submit}>
        {isRegister && <label className="field">Full name<input value={name} onChange={e => setName(e.target.value)} autoComplete="name" placeholder="Alex Morgan" required minLength={2} maxLength={80}/></label>}
        <label className="field">Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required /></label>
        <label className="field">Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder="••••••••••" required minLength={isRegister ? 10 : 1}/>{isRegister && <small>Use at least 10 characters.</small>}</label>
        <ErrorNote error={error}/>
        <Button type="submit" loading={loading} className="btn-full">{isRegister ? 'Create account' : 'Sign in'}<ArrowRight size={17}/></Button>
      </form>
      <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to KeyGuard?'} <button type="button" onClick={() => { setMode(isRegister ? 'login' : 'register'); setError(''); }}>{isRegister ? 'Sign in' : 'Create an account'}</button></p>
      <div className="auth-privacy"><LockKeyhole size={15}/> Your password is never included in typing analysis.</div>
    </div></div>
  </div>;
}
