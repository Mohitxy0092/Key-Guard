import React, { useEffect, useState } from 'react';
import { BarChart3, FlaskConical, Info, RotateCcw, Send } from 'lucide-react';
import { api } from '../lib/api';
import { ENROLLMENT_TEXT, formatScore } from '../lib/constants';
import useKeystrokeCapture from '../hooks/useKeystrokeCapture';
import { Button, ErrorNote, SectionHead, SuccessNote } from './Shared';

function percent(value) { return value == null ? 'Not enough data' : `${(value * 100).toFixed(1)}%`; }
export default function Evaluation({ profile, onStepUp }) {
  const [typed, setTyped] = useState('');
  const [label, setLabel] = useState('genuine');
  const [consent, setConsent] = useState(false);
  const [metrics, setMetrics] = useState(null);
  const [last, setLast] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const capture = useKeystrokeCapture();
  const load = () => api('/evaluation/metrics').then(setMetrics).catch(e => {if(e.status === 428) onStepUp(); else setError(e.message);});
  useEffect(() => { if (profile?.enrolled) void load(); }, [profile?.enrolled]);
  const reset = () => {setTyped(''); capture.clear(); setError('');};
  const send = async () => {
    if (!consent) return setError('Consent is required for each evaluation sample.');
    if (typed !== ENROLLMENT_TEXT) return setError('Type the exact passage shown.');
    if (capture.getCount() < 30) return setError('Please type with your keyboard; pasted content cannot be timed.');
    setLoading(true); setError('');
    try {
      const result = await api('/evaluation/sample', { method: 'POST', body: { ...capture.snapshot(), label, consent: true } });
      setLast(result); reset(); await load();
    } catch(e) { setError(e.message); if(e.status === 428) onStepUp(); }
    finally { setLoading(false); }
  };
  const selected = metrics?.rates?.find(r => r.threshold === metrics?.activeAcceptanceThreshold) || metrics?.rates?.[2];
  return <div><SectionHead eyebrow="03 / EVALUATION" title="Biometric evaluation lab" description="Collect consented, ground-truth-labeled samples to measure false accepts and false rejects." />
    <div className="three-col small-metrics"><div className="metric-card"><span className="muted">Total attempts</span><strong>{metrics?.total ?? '—'}</strong><small>Evaluation-only submissions</small></div><div className="metric-card"><span className="muted">False acceptance rate</span><strong>{selected ? percent(selected.far) : '—'}</strong><small>At threshold {selected?.threshold ?? metrics?.activeAcceptanceThreshold ?? 1.9}</small></div><div className="metric-card"><span className="muted">False rejection rate</span><strong>{selected ? percent(selected.frr) : '—'}</strong><small>At threshold {selected?.threshold ?? metrics?.activeAcceptanceThreshold ?? 1.9}</small></div></div>
    <div className="two-col"><div className="panel"><div className="panel-heading"><h3><FlaskConical size={19}/> Collect a labeled sample</h3></div>
      {!profile?.enrolled ? <p>Enroll your typing profile first to collect evaluation data.</p> : <><p className="support-copy">The account owner should collect their own samples, then ask a consenting volunteer to type as the “impostor” for a controlled comparison. This does not affect login or session policy.</p>
        <label className="field">Known identity of the typist<select value={label} onChange={e => setLabel(e.target.value)}><option value="genuine">Genuine — enrolled user</option><option value="impostor">Impostor — volunteer tester</option></select></label>
        <div className="passage">{ENROLLMENT_TEXT}</div>
        <label className="field">Retype passage<input value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={capture.onKeyDown} onKeyUp={capture.onKeyUp} onPaste={e => e.preventDefault()} spellCheck={false} autoComplete="off" placeholder="Type here without pasting"/></label>
        <div className="capture-footer"><span>{capture.count} key presses</span><span>{typed.length} / {ENROLLMENT_TEXT.length} characters</span></div>
        <label className="check-line"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)}/><span>The typist has volunteered and agreed to storage of this labeled timing score for research evaluation.</span></label>
        <ErrorNote error={error}/>
        {last && <SuccessNote>{last.status === 'scored' ? `Sample saved — score ${formatScore(last.score)} (${last.label}).` : 'Sample saved as inconclusive; excluded from FAR/FRR.'}</SuccessNote>}
        <div className="action-row"><Button variant="secondary" onClick={reset}><RotateCcw size={16}/> Reset</Button><Button loading={loading} disabled={typed !== ENROLLMENT_TEXT} onClick={send}><Send size={16}/> Save evaluation</Button></div>
      </>}
    </div><div className="panel"><div className="panel-heading"><h3><Info size={19}/> Understand the metrics</h3></div>
      <div className="formula-panel"><span>FALSE ACCEPTANCE RATE</span><code>FAR = false accepts / impostor attempts</code><p>Of the scored volunteer impostor attempts, how often did the system mistakenly accept them?</p></div>
      <div className="formula-panel"><span>FALSE REJECTION RATE</span><code>FRR = false rejects / genuine attempts</code><p>Of the scored genuine attempts, how often were they incorrectly flagged?</p></div>
      <div className="privacy-callout"><BarChart3 size={18}/><span>Thresholds change FAR and FRR; the samples are never used to retrain your profile.</span></div>
    </div></div>
    <div className="panel mt-20"><div className="panel-heading"><h3><BarChart3 size={19}/> Threshold sensitivity</h3><span className="step-chip">{metrics?.scored ?? 0} scored / {metrics?.inconclusive ?? 0} inconclusive</span></div>
      {metrics?.rates?.length ? <div className="table-scroll"><table><thead><tr><th>Distance threshold</th><th>FAR</th><th>FRR</th><th>Genuine</th><th>Impostor</th></tr></thead><tbody>{metrics.rates.map(r => <tr key={r.threshold} className={r.threshold === metrics?.activeAcceptanceThreshold ? 'highlight-row' : ''}><td className="mono">{r.threshold.toFixed(1)}</td><td>{percent(r.far)}</td><td>{percent(r.frr)}</td><td>{r.genuineCount}</td><td>{r.impostorCount}</td></tr>)}</tbody></table></div> : <div className="empty-state">Submit labeled samples to populate this table.</div>}
      <p className="table-note">Inconclusive samples are excluded from both denominators. Numbers remain undefined until a real sample exists for each class; no accuracy claims are made before data collection.</p>
    </div>
  </div>;
}
