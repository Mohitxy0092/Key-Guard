import React, { useEffect, useRef, useState } from 'react';
import {
  Activity, ArrowRight, Keyboard, PauseCircle, ShieldAlert,
  ShieldCheck, Sparkles, WandSparkles, Fingerprint,
  FlaskConical, Download, RotateCcw, Users, BarChart3
} from 'lucide-react';
import { api } from '../lib/api';
import { formatScore } from '../lib/constants';
import useKeystrokeCapture from '../hooks/useKeystrokeCapture';
import useRhythmScope from '../hooks/useRhythmScope';
import { useFreshPracticePrompt } from '../hooks/useFreshPracticePrompt';
import { addLabRecord, computeEvaluation, exportLabCsv, sanitiseLabRecord, simulateThreshold } from '../lib/behaviorLab.mjs';
import { forgeChallenge, selectChallengeMode } from '../lib/extremeLab.mjs';
import ExtremeMissionControl from './ExtremeMissionControl';
import { Button, ErrorNote, RiskPill, SectionHead } from './Shared';
import './MonitoringLab.css';

const FALLBACK_ENROLLMENT_PHRASE = 'the quick brown fox jumps over the lazy dog';
const historyKey = identity => `keyguard:identity-lab:v1:${encodeURIComponent(String(identity))}`;

function readLabHistory(identity) {
  if (!identity) return [];
  try {
    const json = window.localStorage.getItem(historyKey(identity));
    const value = JSON.parse(json || '[]');
    return Array.isArray(value) ? value.slice(-80).map(sanitiseLabRecord) : [];
  } catch { return []; }
}

function numberOrDash(value, suffix = '') {
  return Number.isFinite(value) ? `${value}${suffix}` : '—';
}

function percentOrDash(value) {
  return Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : 'Not enough data';
}

function RiskTimeline({ history }) {
  const recent = history.slice(-12);
  return <div className="kg-trust-timeline" aria-label="Last twelve real scoring decisions">
    {recent.length ? recent.map((record, i) => (
      <div className={`kg-timeline-event kg-${record.riskLevel}`} key={`${record.at}-${i}`}
        title={`${record.riskLevel} · ${record.truth} · score ${numberOrDash(record.score)}`}>
        <span className="kg-timeline-dot" />
        <small>{Number.isFinite(record.score) ? record.score.toFixed(1) : '?'}</small>
      </div>
    )) : <p className="kg-empty-inline">Complete a scoring window to start your decision timeline.</p>}
  </div>;
}

function RhythmFingerprint({ current, last, reference }) {
  const signature = current?.observed ? current : last;
  const bars = signature?.pulses?.length ? signature.pulses : [];
  return <div className="kg-rhythm-wrap">
    <div className="kg-wavehead">
      <span className="kg-eyebrow">LIVE RHYTHM SIGNATURE</span>
      <span className="kg-scope-tag"><span className="kg-little-dot" /> Local visualization</span>
    </div>
    <div className="kg-signal-wave" aria-label="Visualized key hold durations, not an identity decision">
      {bars.length ? bars.map((height, index) =>
        <i key={index} className="kg-pulse-bar" style={{ height: `${height}%` }} />
      ) : <div className="kg-wave-empty">Start typing to see a live keyboard-rhythm waveform.</div>}
    </div>
    <div className="kg-rhythm-metrics">
      <div><span>Average hold</span><strong>{numberOrDash(signature?.meanDwell, ' ms')}</strong></div>
      <div><span>Average gap</span><strong>{numberOrDash(signature?.meanFlight, ' ms')}</strong></div>
      <div><span>Hold variability</span><strong>{numberOrDash(signature?.dwellVariability, ' ms')}</strong></div>
    </div>
    <p className="kg-microcopy">
      {reference
        ? `Local reference from your first owner-labeled low-risk test: ${numberOrDash(reference.meanDwell, ' ms')} average hold. This is a visual comparison, not the server's identity model.`
        : 'A local reference will appear after the first owner-labeled low-risk window. The server still makes all trust decisions.'}
    </p>
  </div>;
}

/**
 * Parent should pass userId={user._id || user.id} and the EXACT phrase from Enrollment.jsx.
 * Changing authenticated users remounts MonitoringSession, clearing the in-memory typing buffer.
 */
export default function Monitoring(props) {
  if (!props.profile?.enrolled) return <div>
    <SectionHead eyebrow="02 / LIVE MONITORING" title="Enrollment required"
      description="Create a behavioral baseline before monitoring your session." />
    <div className="panel complete-panel">
      <Keyboard size={42} className="muted-icon" />
      <h3>Start with enrollment</h3>
      <p>Five short typing repetitions are all you need.</p>
      <Button onClick={props.goEnroll}>Go to enrollment <ArrowRight size={17} /></Button>
    </div>
  </div>;
  const identity = props.userId || props.profile?.userId || null;
  return <MonitoringSession key={identity || 'anonymous-session'} {...props} identity={identity} />;
}

function MonitoringSession({
  profile, identity, enrollmentPhrase, onRefresh, onStepUp, onLogout
}) {
  const [notes, setNotes] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [truth, setTruth] = useState('genuine');
  const [sandboxThreshold, setSandboxThreshold] = useState(2.0);
  const [challengeMode, setChallengeMode] = useState('auto');
  const [history, setHistory] = useState(() => readLabHistory(identity));
  const [lastRhythm, setLastRhythm] = useState(null);
  const [reference, setReference] = useState(null);
  const busy = useRef(false);
  const historyRef = useRef(history);
  const capture = useKeystrokeCapture();
  const scope = useRhythmScope();
  const { prompt, testNumber, nextTest } = useFreshPracticePrompt(
    identity || 'guest', enrollmentPhrase || profile?.enrollmentPhrase || FALLBACK_ENROLLMENT_PHRASE
  );
  const evaluation = computeEvaluation(history);
  const whatIf = simulateThreshold(history, sandboxThreshold);
  const liveRhythm = scope.snapshot();
  const actualChallengeMode = selectChallengeMode(history, challengeMode);
  const challengeText = forgeChallenge(prompt, enrollmentPhrase || profile?.enrollmentPhrase || FALLBACK_ENROLLMENT_PHRASE, actualChallengeMode);

  // Only aggregates and manually assigned study labels persist in this browser.
  // No keystroke event arrays, typed text, or per-key timing histories are saved here.
  useEffect(() => {
    historyRef.current = history;
    if (!identity) return; // Never share evaluation history under a generic 'guest' key.
    try { window.localStorage.setItem(historyKey(identity), JSON.stringify(history)); }
    catch { /* Private browsing or quota: session still works in memory. */ }
  }, [history, identity]);

  const clearInput = () => {
    setNotes('');
    capture.clear();
    scope.clear();
  };

  const startNewTest = () => {
    if (busy.current || loading) return;
    clearInput();
    setError('');
    nextTest();
  };

  const submitWindow = async () => {
    if (!enabled || capture.getCount() < 40 || busy.current) return;
    busy.current = true;
    setLoading(true);
    setError('');
    const sample = capture.snapshot();
    const windowRhythm = scope.snapshot();
    const declaredTypist = truth;
    capture.clear();
    scope.clear();

    try {
      // Scores always come from the REAL, unchanged KeyGuard backend.
      const next = await api('/monitor/score', { method: 'POST', body: sample });
      setResult(next);
      setLastRhythm(windowRhythm);
      const nextHistory = addLabRecord(historyRef.current, {
        at: new Date().toISOString(),
        truth: declaredTypist,
        score: next.score,
        riskLevel: next.riskLevel,
        coverage: next.coverage,
        matchedFeatures: next.matchedFeatures,
        actionTaken: next.actionTaken
      });
      // Save synchronously so a server-triggered logout cannot lose the last decision.
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      if (identity) {
        try { window.localStorage.setItem(historyKey(identity), JSON.stringify(nextHistory)); }
        catch { /* Private browsing: the current page still has its live data. */ }
      }
      if (!reference && declaredTypist === 'genuine' && next.riskLevel === 'low'
          && windowRhythm.observed >= 20) setReference(windowRhythm);

      if (next.actionTaken === 'logout') {
        // The backend revokes/ends this session; do not replace its decision with a simulation.
        onLogout('High-risk typing was detected in two consecutive windows. Your session was ended.');
        return;
      }
      // A successful API response closes this test and gives the user a fresh challenge.
      clearInput();
      nextTest();
      if (next.stepUpRequired) {
        setEnabled(false);
        onStepUp();
      }
      onRefresh();
    } catch (e) {
      setError(e?.message || 'Unable to score this typing sample.');
      if (e?.status === 401) onLogout('Your session ended. Please sign in again.');
      if (e?.status === 428) { setEnabled(false); onStepUp(); }
      // Lost samples are not logged as valid decisions or counted toward FAR/FRR.
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const onKeyDown = e => {
    if (!enabled || busy.current) return;
    capture.onKeyDown(e);
    scope.onKeyDown(e);
  };

  const onKeyUp = e => {
    if (!enabled || busy.current) return;
    capture.onKeyUp(e);
    scope.onKeyUp(e);
    if (capture.getCount() >= 60) void submitWindow();
  };

  const exportCsv = () => {
    if (!history.length) return;
    const blob = new Blob([exportLabCsv(history)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keyguard-identity-defense-lab-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div>
    <SectionHead eyebrow="02 / LIVE MONITORING" title="Extreme Identity Defense Lab"
      description="Beyond a generic dashboard: see your rhythm, challenge a session with a consented volunteer, and measure real FAR / FRR."
      aside={<RiskPill risk={result?.riskLevel || 'none'} />} />

    <div className="kg-hero-strip">
      <div><Fingerprint size={22} /><span>LIVE RHYTHM DNA</span></div>
      <div><Users size={22} /><span>CONSENTED IDENTITY SWITCH</span></div>
      <div><BarChart3 size={22} /><span>REAL DECISION FORENSICS</span></div>
      <div><FlaskConical size={22} /><span>FAR / FRR RESEARCH LAB</span></div>
    </div>

    <div className="monitor-status">
      <div className={`monitor-indicator ${enabled ? 'monitor-on' : ''}`}><Activity size={22} /></div>
      <div>
        <strong>{enabled ? 'Monitoring enabled' : 'Monitoring paused'}</strong>
        <p>{enabled ? 'Timing is measured only in the editor below.' : 'Enable monitoring when you want to run a test.'}</p>
      </div>
      <Button variant={enabled ? 'secondary' : 'primary'} disabled={loading}
        onClick={() => { setEnabled(!enabled); clearInput(); }}>
        {enabled ? <PauseCircle size={17} /> : <Sparkles size={17} />}
        {enabled ? 'Pause' : 'Enable monitoring'}
      </Button>
    </div>

    <div className="two-col monitor-layout">
      <div className="panel">
        <div className="panel-heading">
          <h3><Keyboard size={19} /> Challenge editor</h3>
          <span className="live-chip"><span /> OPT-IN AREA</span>
        </div>

        <div className="kg-challenge-label">
          <span>CHALLENGE #{testNumber}</span>
          <span>Fresh test on every completed window</span>
        </div>
        <div className="kgx-forge">
          <div><label htmlFor="kgx-forge-mode">⚡ ADAPTIVE CHALLENGE FORGE</label>
            <select id="kgx-forge-mode" value={challengeMode} disabled={loading || capture.count > 0}
              onChange={e => { setChallengeMode(e.target.value); clearInput(); }}>
              <option value="auto">Auto research mode</option>
              <option value="anchor">Anchor-rich</option>
              <option value="mixed">Balanced mix</option>
              <option value="explore">Discovery</option>
            </select>
          </div>
          <p><strong>Current mode: {actualChallengeMode}.</strong> In Auto, the next test emphasizes the enrollment
          passage after inconclusive or low-coverage windows. This adapts practice text only, not your server security policy.</p>
        </div>
        <div className="kg-challenge-text">{challengeText}</div>

        <div className="kg-trial-picker" role="group" aria-label="Who is typing this test?">
          <div className="kg-trial-copy">
            <strong>Who is typing now?</strong>
            <small>Label before typing so the evaluation has a declared ground truth.</small>
          </div>
          <button type="button" className={`kg-trial-option ${truth === 'genuine' ? 'selected' : ''}`}
            disabled={loading || capture.count > 0} onClick={() => setTruth('genuine')}>Account owner</button>
          <button type="button" className={`kg-trial-option ${truth === 'impostor' ? 'selected' : ''}`}
            disabled={loading || capture.count > 0} onClick={() => setTruth('impostor')}>Guest volunteer</button>
        </div>
        {truth === 'impostor' && <div className="kg-volunteer-note">
          <Users size={17} /> Only test with a willing volunteer using this project's own demo session.
          This is an evaluation label, not a way to bypass authentication.
        </div>}
        <textarea className="practice-editor" value={notes}
          onChange={e => setNotes(e.target.value)}
          onKeyDown={enabled && !loading ? onKeyDown : undefined}
          onKeyUp={onKeyUp}
          disabled={!enabled || loading}
          maxLength={5000}
          placeholder={enabled ? 'Type the challenge naturally…' : 'Enable monitoring to start typing…'}
          spellCheck={false} autoComplete="off" autoCorrect="off"
          aria-label={`Challenge ${testNumber} typing area`} />
        <div className="capture-footer">
          <span>{capture.count} / 60 keystrokes in current window</span>
          <span>Existing scoring API unchanged</span>
        </div>
        <div className="progress-track window-progress">
          <div style={{ width: `${Math.min(100, capture.count / 60 * 100)}%` }} />
        </div>
        <ErrorNote error={error} />
        <div className="action-row kg-actions">
          <Button variant="secondary" onClick={clearInput} disabled={loading}>Clear</Button>
          <Button variant="secondary" onClick={startNewTest} disabled={loading || capture.count > 0}>
            New challenge <RotateCcw size={15} />
          </Button>
          <Button onClick={() => void submitWindow()} loading={loading}
            disabled={!enabled || capture.count < 40}>Score window <ArrowRight size={16} /></Button>
        </div>
      </div>

      <div className="panel scoring-panel">
        <div className="panel-heading"><h3><WandSparkles size={19} /> Decision X-ray</h3></div>
        {result ? <>
          <div className="score-center">
            <span>NORMALIZED DISTANCE</span>
            <strong>{formatScore(result.score)}</strong>
            <RiskPill risk={result.riskLevel} />
          </div>
          <div className="scoring-details">
            <div><span>Matched features</span><strong>{numberOrDash(result.matchedFeatures)}</strong></div>
            <div><span>Feature coverage</span><strong>{percentOrDash(result.coverage)}</strong></div>
            <div><span>Policy action</span><strong className="capitalize">{result.actionTaken || '—'}</strong></div>
          </div>
          <div className={`notice ${result.riskLevel === 'low' ? 'success' : 'info'}`}>
            {result.riskLevel === 'inconclusive'
              ? 'Insufficient comparable timing features. This is NOT counted as a rejection.'
              : result.riskLevel === 'low'
                ? 'Server classified this window as low risk. A low normalized distance means less drift.'
                : result.riskLevel === 'medium'
                  ? 'Server classified this window as medium risk. Follow the re-verification policy.'
                  : 'Server classified this window as high risk. The server controls any session termination.'}
          </div>
        </> : <div className="analysis-placeholder">
          <div><ShieldCheck size={35} /></div>
          <h4>Awaiting first decision</h4>
          <p>Type 40+ keystrokes to score manually, or 60 to score automatically.</p>
        </div>}
        <div className="kg-explain-card">
          <strong>What the decision actually means</strong>
          <p>Normalized distance comes from the backend comparison with your enrolled profile.
            Feature coverage measures how much could be compared; risk and actions come from the
            backend policy—not from this visualization.</p>
        </div>
      </div>
    </div>

    <div className="kg-lab-grid">
      <section className="panel kg-lab-panel">
        <div className="panel-heading"><h3><Fingerprint size={19} /> Rhythm DNA</h3></div>
        <RhythmFingerprint current={liveRhythm} last={lastRhythm} reference={reference} />
      </section>
      <section className="panel kg-lab-panel">
        <div className="panel-heading"><h3><BarChart3 size={19} /> Trust decision timeline</h3></div>
        <p className="kg-section-desc">Every dot is a real response from <code>/monitor/score</code>,
          not a scripted security event. Hover a dot to inspect its label and distance.</p>
        <RiskTimeline history={history} />
        <div className="kg-legend">
          <span><i className="kg-dot-low" /> Low</span>
          <span><i className="kg-dot-medium" /> Medium</span>
          <span><i className="kg-dot-high" /> High</span>
          <span><i className="kg-dot-inconclusive" /> Inconclusive</span>
        </div>
        <p className="kg-microcopy">Results stored in this browser are limited to the latest 80
          derived score summaries and your declared owner/volunteer labels.</p>
      </section>
    </div>

    <section className="panel kg-evaluation-panel">
      <div className="kg-eval-heading">
        <div>
          <span className="kg-eyebrow">RESEARCH MODE</span>
          <h3><FlaskConical size={21} /> Identity-switch accuracy lab</h3>
          <p>Have the account owner type some windows, then ask a consenting volunteer to type
            others. These labels are manually declared—not independently verified.</p>
        </div>
        <div className="kg-export-actions">
          <Button variant="secondary" disabled={!history.length} onClick={exportCsv}>
            <Download size={16} /> Export anonymized CSV
          </Button>
          <Button variant="secondary" disabled={!history.length}
            onClick={() => { if (window.confirm('Clear this browser\'s local evaluation history?')) setHistory([]); }}>
            Clear lab data
          </Button>
        </div>
      </div>
      <div className="kg-metric-cards">
        <div className="kg-metric-card"><span>FALSE ACCEPTANCE RATE</span><strong>{percentOrDash(evaluation.far)}</strong>
          <small>Guest samples mistakenly classified as low risk</small></div>
        <div className="kg-metric-card"><span>FALSE REJECTION RATE</span><strong>{percentOrDash(evaluation.frr)}</strong>
          <small>Owner samples incorrectly flagged as medium/high risk</small></div>
        <div className="kg-metric-card"><span>EVALUATED WINDOWS</span><strong>{evaluation.decided}</strong>
          <small>{evaluation.inconclusive} inconclusive · {evaluation.total} saved total</small></div>
      </div>
      <div className="kg-confusion-grid" role="table" aria-label="Owner and guest decision counts">
        <div role="row" className="kg-row-label"><span>Declared identity</span><span>Accepted (low)</span><span>Flagged (medium / high)</span></div>
        <div role="row"><span>Account owner</span><strong>{evaluation.genuineAccepted}</strong><strong>{evaluation.genuineRejected}</strong></div>
        <div role="row"><span>Guest volunteer</span><strong>{evaluation.impostorAccepted}</strong><strong>{evaluation.impostorRejected}</strong></div>
      </div>
      <div className="kg-threshold-lab">
        <div className="kg-threshold-title">
          <div><strong>Threshold Time Machine</strong><small>Research sandbox · Does NOT change live security policy</small></div>
          <output>{sandboxThreshold.toFixed(1)} normalized distance</output>
        </div>
        <label htmlFor="kg-threshold-slider">Explore hypothetical accept/reject thresholds on past scored windows</label>
        <input id="kg-threshold-slider" aria-label="Hypothetical acceptance threshold" type="range"
          min="0.5" max="6" step="0.1" value={sandboxThreshold}
          onChange={e => setSandboxThreshold(Number(e.target.value))} />
        <div className="kg-threshold-results">
          <span>Hypothetical FAR <strong>{percentOrDash(whatIf.far)}</strong></span>
          <span>Hypothetical FRR <strong>{percentOrDash(whatIf.frr)}</strong></span>
          <span>Eligible windows <strong>{whatIf.decided}</strong></span>
        </div>
        <p className="kg-microcopy">Under this hypothetical rule, distance below the slider value
          counts as accepted; at or above it counts as flagged. Inconclusive windows are excluded.
          The real KeyGuard server thresholds, policies and scores remain untouched.</p>
      </div>
      <p className="kg-research-note">Research note: FAR and FRR require enough *independently
        confirmed, consented* samples from different people to be meaningful. These live counts
        are a demonstration dataset, not a validated biometric accuracy claim. Inconclusive samples
        are excluded from the denominators.</p>
    </section>
    <ExtremeMissionControl history={history} threshold={sandboxThreshold}
      liveRhythm={liveRhythm} lastRhythm={lastRhythm} />
    <div className="privacy-callout kg-bottom-privacy">
      <ShieldAlert size={18} />
      <span>Privacy and security: the new rhythm view runs locally and does not export typed text.
        The existing capture hook still controls the data sent to the server—inspect its snapshot()
        format before claiming no key identifiers leave the browser. Keystroke dynamics is only
        a supporting signal; browser timings can be forged.</span>
    </div>
  </div>;
}
