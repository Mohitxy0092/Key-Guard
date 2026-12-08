import React, { useState } from 'react';
import { ArrowRight, Fingerprint, Info, Keyboard, RotateCcw, ShieldCheck } from 'lucide-react';
import useKeystrokeCapture from '../hooks/useKeystrokeCapture';
import { ENROLLMENT_TEXT } from '../lib/constants';
import { api } from '../lib/api';
import { Button, ErrorNote, SectionHead, SuccessNote } from './Shared';

export default function Enrollment({ profile, onProfile, goMonitor, onStepUp }) {
  const [typed, setTyped] = useState('');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const capture = useKeystrokeCapture();
  const clear = () => { setTyped(''); capture.clear(); setError(''); };
  const save = async () => {
    if (!consent) return setError('Please consent to collection of typing timing statistics.');
    if (typed !== ENROLLMENT_TEXT) return setError('Type the passage exactly as shown, including punctuation.');
    const sample = capture.snapshot();
    if (sample.keyCount < 30) return setError('Please type the passage using your keyboard, not paste.');
    setSaving(true); setError('');
    try {
      const result = await api('/profile/enroll', { method: 'POST', body: { ...sample, consent: true } });
      clear();
      setSuccess(result.enrolled ? 'Enrollment complete. Your typing profile is ready.' : `Sample saved. ${result.collected} of 5 repetitions completed.`);
      onProfile();
    } catch (e) { setError(e.message); if (e.status === 428) onStepUp(); }
    finally { setSaving(false); }
  };
  if (profile?.enrolled) return <div><SectionHead eyebrow="01 / ENROLLMENT" title="Profile ready" description="Your baseline typing rhythm has been captured successfully."/>
    <div className="panel complete-panel"><div className="complete-icon"><ShieldCheck size={34}/></div><h3>Behavioral identity enrolled</h3><p>Derived from {profile.collected} timed repetitions across {profile.featureCount} unique key and key-pair features.</p><Button onClick={goMonitor}>Start monitoring <ArrowRight size={17}/></Button></div></div>;
  const pct = Math.min(100, (profile?.collected || 0) / 5 * 100);
  return <div><SectionHead eyebrow="01 / ENROLLMENT" title="Teach KeyGuard your rhythm" description="Type the same passage five times so we can learn your natural keystroke timings."/>
    <div className="stat-banner"><div className="stat-banner-icon"><Fingerprint size={25}/></div><div><strong>Typing profile setup</strong><p>{profile?.collected || 0} of 5 samples collected</p></div><span className="progress-number">{Math.round(pct)}%</span></div>
    <div className="progress-track"><div style={{ width: `${pct}%` }}/></div>
    <div className="two-col enrollment-grid"><div className="panel"><div className="panel-heading"><h3><Keyboard size={19}/> Type this exact passage</h3><span className="step-chip">Round {(profile?.collected || 0) + 1} / 5</span></div>
      <div className="passage">{ENROLLMENT_TEXT}</div>
      <label className="field">Your typing area<input spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" value={typed} onChange={e => {setTyped(e.target.value); setSuccess('');}} onKeyDown={capture.onKeyDown} onKeyUp={capture.onKeyUp} onPaste={e => e.preventDefault()} placeholder="Begin typing the passage here…" /></label>
      <div className="capture-footer"><span>{typed.length} / {ENROLLMENT_TEXT.length} characters</span><span>{capture.count} key presses captured</span></div>
      <label className="check-line"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/><span>I consent to recording timing statistics for the account's behavioral profile.</span></label>
      <ErrorNote error={error}/>{success && <SuccessNote>{success}</SuccessNote>}
      <div className="action-row"><Button variant="secondary" onClick={clear}><RotateCcw size={16}/> Clear</Button><Button loading={saving} onClick={save} disabled={typed !== ENROLLMENT_TEXT}>Save this sample <ArrowRight size={16}/></Button></div>
    </div><div className="panel explanation-panel"><div className="panel-heading"><h3><Info size={19}/> What we're measuring</h3></div>
      <div className="explain-step"><span className="explain-icon">01</span><div><strong>Dwell time</strong><p>How long you hold each key before releasing it.</p></div></div>
      <div className="explain-step"><span className="explain-icon">02</span><div><strong>Flight time</strong><p>Time between releasing a key and pressing the next key.</p></div></div>
      <div className="explain-step"><span className="explain-icon">03</span><div><strong>Baseline statistics</strong><p>We calculate the mean and standard deviation of your stable timing patterns.</p></div></div>
      <div className="privacy-callout"><ShieldCheck size={19}/><span>Only timing features are sent to the server. Your password, typed passage, and unaggregated key event stream are not stored.</span></div>
    </div></div>
  </div>;
}
