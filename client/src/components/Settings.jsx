import React, { useState } from 'react';
import { CircleAlert, LockKeyhole, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { Button, ErrorNote, SectionHead, SuccessNote } from './Shared';

export default function Settings({ profile, onReset, onStepUp }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const reset = async () => {
    setError(''); setDone('');
    if (!confirm) return setError('Check the confirmation box before deleting behavioral data.');
    setLoading(true);
    try {
      const result = await api('/profile/reset', { method: 'POST', body: { password } });
      setPassword(''); setConfirm(false); setDone(result.message); onReset();
    } catch (e) {setError(e.message); if(e.status === 428) onStepUp();}
    finally {setLoading(false);}
  };
  return <div><SectionHead eyebrow="05 / PRIVACY AND SETTINGS" title="Your data, your control" description="Manage the behavior-based authentication data associated with your account."/>
    <div className="two-col"><div className="panel"><div className="panel-heading"><h3><ShieldCheck size={19}/> Privacy controls</h3></div><div className="privacy-row"><strong>Explicit capture area</strong><p>Keystroke analysis is attached only to the enrollment, evaluation, and opt-in practice editor fields, never password inputs.</p></div>
      <div className="privacy-row"><strong>Stored information</strong><p>Enrollment timing averages, profile means/standard deviations, evaluation labels and scores, plus session risk and audit events.</p></div>
      <div className="privacy-row"><strong>Temporary enrollment retention</strong><p>Enrollment summary samples expire automatically after 30 days in MongoDB (TTL cleanup can be delayed slightly).</p></div>
      <div className="privacy-row"><strong>Profile state</strong><p>{profile?.enrolled ? `Active · ${profile.featureCount} recognized timing features` : 'No behavioral profile enrolled yet.'}</p></div>
    </div><div className="panel danger-panel"><div className="panel-heading"><h3><Trash2 size={19}/> Erase behavioral data</h3></div>
      <div className="notice info"><CircleAlert size={19}/> Deleting your profile also removes enrollment samples, associated risk logs, and evaluation records. Your login account remains active.</div>
      <label className="field">Confirm your password<input value={password} type="password" autoComplete="current-password" onChange={e => setPassword(e.target.value)} placeholder="Enter account password"/></label>
      <label className="check-line"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)}/><span>I understand my behavioral profile and associated research data will be deleted.</span></label>
      <ErrorNote error={error}/>{done && <SuccessNote>{done}</SuccessNote>}
      <Button variant="danger" onClick={reset} loading={loading} disabled={!password}><RotateCcw size={16}/> Erase and require re-enrollment</Button>
    </div></div>
  </div>;
}
