import React, { useEffect, useMemo, useState } from 'react';
import { Activity, BarChart3, Download, Fingerprint, FlaskConical, PauseCircle,
  ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { buildForensicReceipt, driftLens, pulseHistogram, researchPoints, thresholdSweep } from '../lib/extremeLab.mjs';
import './ExtremeMissionControl.css';

const pct = number => Number.isFinite(number) ? `${(number * 100).toFixed(1)}%` : '—';
const num = number => Number.isFinite(number) ? number.toFixed(2) : '—';
const COLORS = { genuine: '#46d9ca', impostor: '#ff8a9d' };

function downloadText(name, content, mime = 'application/json') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function Field({ label, value }) {
  return <div className="kgx-field"><small>{label}</small><strong>{value}</strong></div>;
}

/** Controlled playback of server score summaries. No fabricated event data. */
function ForensicCinema({ points, selectedIndex, setSelectedIndex, threshold }) {
  const [playing, setPlaying] = useState(false);
  const resolvedIndex = points.findIndex(item => item.index === selectedIndex);
  const index = resolvedIndex >= 0 ? resolvedIndex : Math.max(0, points.length - 1);
  const selected = points.length ? points[index] : null;
  useEffect(() => {
    if (!playing || !points.length) return undefined;
    const interval = window.setInterval(() => {
      setSelectedIndex(previous => {
        const i = points.findIndex(row => row.index === previous);
        return points[(i + 1) % points.length].index;
      });
    }, 1400);
    return () => window.clearInterval(interval);
  }, [playing, points, setSelectedIndex]);
  useEffect(() => { if (!points.length) setPlaying(false); }, [points.length]);

  const step = delta => {
    if (!points.length) return;
    setPlaying(false);
    setSelectedIndex(points[(index + delta + points.length) % points.length].index);
  };
  return <div className="kgx-cinema">
    <div className="kgx-cinema-header">
      <span className="kgx-overline">FORENSIC FLIGHT RECORDER</span>
      <strong>{selected ? `WINDOW ${index + 1} / ${points.length}` : 'NO SCORED WINDOWS'}</strong>
    </div>
    {selected ? <>
      <div className="kgx-record-card">
        <div className="kgx-record-top">
          <span className={`kgx-risk kgx-risk-${selected.riskLevel}`}>{selected.riskLevel.toUpperCase()}</span>
          <span>{new Date(selected.at).toLocaleString()}</span>
        </div>
        <div className="kgx-record-number">{num(selected.score)} <small>normalized distance</small></div>
        <div className="kgx-field-grid">
          <Field label="Claimed typist" value={selected.truth === 'genuine' ? 'Account owner' : selected.truth === 'impostor' ? 'Guest volunteer' : 'Unlabeled'} />
          <Field label="Coverage" value={pct(selected.coverage)} />
          <Field label="Matched features" value={selected.matchedFeatures} />
          <Field label="Server action" value={selected.actionTaken} />
        </div>
        <p className="kgx-case-explain">Server verdict: <b>{selected.riskLevel}</b>. In the separate research sandbox,
          distance {num(selected.score)} would be <b>{selected.score < threshold ? 'accepted' : 'flagged'}</b> under
          hypothetical threshold {threshold.toFixed(1)}. This does not override the server verdict.</p>
      </div>
      <div className="kgx-cinema-controls">
        <button type="button" onClick={() => step(-1)} aria-label="Previous recorded score">◀ Previous</button>
        <button type="button" className="kgx-play" onClick={() => setPlaying(value => !value)}>
          {playing ? <PauseCircle size={15} /> : <Activity size={15} />} {playing ? 'Pause replay' : 'Play replay'}
        </button>
        <button type="button" onClick={() => step(1)} aria-label="Next recorded score">Next ▶</button>
      </div>
    </> : <p className="kgx-empty">Complete a real scoring window to activate replay.</p>}
    <p className="kgx-note">Replays stored scoring decisions only. It does not recreate private typing or re-run authentication.</p>
  </div>;
}

function TrustConstellation({ points, threshold, selectedIndex, setSelectedIndex, limit }) {
  const left = 46, right = 606, top = 30, bottom = 236;
  const x = score => left + Math.max(0, Math.min(1, score / limit)) * (right - left);
  const y = coverage => bottom - Math.max(0, Math.min(1, Number.isFinite(coverage) ? coverage : 0)) * (bottom - top);
  return <div className="kgx-scatter-wrap">
    <svg className="kgx-chart" viewBox="0 0 650 275" role="img" aria-label="Research scatter chart of real normalized distances versus matched feature coverage for declared account owners and guest volunteers">
      <defs><linearGradient id="kgx-gridfade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#4cc9c6" stopOpacity=".18"/><stop offset="1" stopColor="#4cc9c6" stopOpacity=".02"/></linearGradient></defs>
      {[0,.25,.5,.75,1].map(t => <g key={t}><line x1={left} y1={y(t)} x2={right} y2={y(t)} stroke="#7194a8" strokeOpacity=".15" />
        <text x={left-9} y={y(t)+4} fontSize="11" textAnchor="end" fill="#8da4b9">{Math.round(t*100)}%</text></g>)}
      {[0,.25,.5,.75,1].map(t=><g key={t}><line x1={x(limit*t)} y1={top} x2={x(limit*t)} y2={bottom} stroke="#7194a8" strokeOpacity=".1"/>
        <text x={x(limit*t)} y={bottom+22} fontSize="11" textAnchor="middle" fill="#8da4b9">{(limit*t).toFixed(1)}</text></g>)}
      <line x1={x(threshold)} x2={x(threshold)} y1={top} y2={bottom} stroke="#e3bb69" strokeDasharray="5 5" strokeWidth="2" />
      <text x={x(threshold)} y="17" fill="#e3bb69" textAnchor="middle" fontSize="10">WHAT-IF THRESHOLD</text>
      {points.map((point) => <circle key={`${point.index}-${point.at}`} cx={x(point.score)} cy={y(point.coverage)}
        r={point.index === selectedIndex ? 9 : 6} fill={COLORS[point.truth] || '#999'} opacity={point.index === selectedIndex ? 1 : .85}
        stroke={point.index === selectedIndex ? '#fff' : '#102335'} strokeWidth="2" className="kgx-scatter-dot"
        tabIndex="0" role="button" aria-label={`Inspect ${point.truth} window with distance ${num(point.score)}`}
        onClick={() => setSelectedIndex(point.index)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelectedIndex(point.index);}}}>
        <title>{`${point.truth} • ${point.riskLevel} • ${num(point.score)} distance • ${pct(point.coverage)} coverage`}</title>
      </circle>)}
      <text x="325" y="271" fontSize="12" textAnchor="middle" fill="#b3c9d6">Normalized distance →</text>
      <text x="12" y="136" fontSize="11" fill="#b3c9d6" textAnchor="middle" transform="rotate(-90 12 136)">Coverage</text>
    </svg>
    <div className="kgx-legend"><span><i style={{background: COLORS.genuine}} /> Owner declared</span>
      <span><i style={{background:COLORS.impostor}} /> Guest declared</span>
      <span><i style={{background:'#e3bb69'}} /> What-if threshold</span></div>
  </div>;
}

function CalibrationArena({ study, threshold }) {
  const width = 560, left = 30, right = 535, top = 25, bottom = 212;
  const x = t => left + t / study.limit * (right-left);
  const y = rate => bottom - (rate ?? 0) * (bottom-top);
  const makePath = key => study.points.some(row=>Number.isFinite(row[key]))
    ? study.points.filter(row=>Number.isFinite(row[key])).map((p,i)=>`${i?'L':'M'}${x(p.threshold).toFixed(2)} ${y(p[key]).toFixed(2)}`).join(' ')
    : null;
  const fPath = makePath('far'), rPath = makePath('frr');
  return <div>
    <div className="kgx-legend"><span><i style={{background:'#f994a8'}} /> False acceptance</span>
      <span><i style={{background:'#44d4c7'}} /> False rejection</span></div>
    <svg className="kgx-chart" viewBox="0 0 570 250" role="img" aria-label="What-if false acceptance and false rejection rate curves at candidate thresholds, based only on labeled real samples">
      {[0,.25,.5,.75,1].map(rate=><g key={rate}><line x1={left} x2={right} y1={y(rate)} y2={y(rate)} stroke="#7895a6" strokeOpacity=".16"/>
        <text x={left-5} y={y(rate)+4} textAnchor="end" fill="#91a7b9" fontSize="10">{Math.round(rate*100)}%</text></g>)}
      <path d={fPath || ''} fill="none" stroke="#f994a8" strokeWidth="3"/>
      <path d={rPath || ''} fill="none" stroke="#44d4c7" strokeWidth="3"/>
      <line x1={x(Math.min(threshold,study.limit))} x2={x(Math.min(threshold,study.limit))} y1={top} y2={bottom} stroke="#e3bb69" strokeDasharray="5 4"/>
      {study.nearEqual && <circle cx={x(study.nearEqual.threshold)} cy={y(study.nearEqual.approximateEer)} r="6" fill="#f5d18f"/>}
      <text x="285" y="244" fill="#b3c9d6" fontSize="11" textAnchor="middle">Hypothetical acceptance threshold →</text>
    </svg>
    <div className="kgx-tiles">
      <Field label="Owner windows" value={study.genuineCount} />
      <Field label="Guest windows" value={study.guestCount} />
      <Field label="Approx. EER (research)" value={pct(study.nearEqual?.approximateEer)} />
    </div>
    <div className="kgx-intervals">
      <p><strong>Current sample FAR interval:</strong> {study.farInterval ? `${pct(study.farInterval.low)}–${pct(study.farInterval.high)}` : 'Not enough guest samples'}</p>
      <p><strong>Current sample FRR interval:</strong> {study.frrInterval ? `${pct(study.frrInterval.low)}–${pct(study.frrInterval.high)}` : 'Not enough owner samples'}</p>
    </div>
    <p className="kgx-note">Curves and approximate equal-error point use retrospective thresholds—not the production policy.
      Wilson intervals indicate uncertainty within this self-declared, potentially biased sample; they do not validate real-world accuracy.</p>
  </div>;
}

export default function ExtremeMissionControl({ history = [], threshold = 2, liveRhythm, lastRhythm }) {
  const points = useMemo(() => researchPoints(history), [history]);
  const [selectedIndex,setSelectedIndex] = useState(null);
  const study = useMemo(() => thresholdSweep(history), [history]);
  const drift = useMemo(() => driftLens(history), [history]);
  const [receiptStatus, setReceiptStatus] = useState('');
  const rhythm = liveRhythm?.observed ? liveRhythm : lastRhythm;
  const histogram = pulseHistogram(rhythm?.pulses || []);
  const limit = Math.max(study.limit, threshold + 0.5);
  const saveReceipt = async () => {
    setReceiptStatus('Building local research receipt…');
    try {
      const data = buildForensicReceipt(history);
      const canonical = JSON.stringify(data);
      // A checksum is useful for accidental-change detection; NOT a digital signature.
      let sha256 = null;
      if (globalThis.crypto?.subtle) {
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
        sha256 = Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,'0')).join('');
      }
      downloadText(`keyguard-research-receipt-${new Date().toISOString().slice(0,10)}.json`,
        JSON.stringify({sha256OfReceipt:sha256, checksumNote:'Not cryptographically signed or independently verified', receipt:data},null,2));
      setReceiptStatus('Receipt saved locally. SHA-256 is a checksum, not identity proof.');
    } catch (e) { setReceiptStatus('Export unavailable: ' + (e?.message||'Unknown error')); }
  };

  return <section className="kgx-mission-root" aria-label="Mission Control security research cockpit">
    <div className="kgx-mission-heading">
      <div><span className="kgx-overline">KEYGUARD // EXTREME LAB</span>
        <h2><Sparkles size={24}/> Security Mission Control</h2>
        <p>Interactive forensics from real scoring results—zero fake risk events, zero policy overrides.</p></div>
      <button className="kgx-receipt-button" type="button" disabled={!history.length} onClick={saveReceipt}>
        <Download size={17}/> Export forensic receipt
      </button>
    </div>
    {receiptStatus && <p className="kgx-note" role="status">{receiptStatus}</p>}
    <div className="kgx-status-ribbon">
      <div><Activity size={20}/><span>Real windows observed</span><strong>{points.length}</strong></div>
      <div><Fingerprint size={20}/><span>Owner drift trend</span><strong className={`kgx-trend-${drift.state}`}>{drift.state === 'insufficient' ? 'Awaiting data' : drift.state === 'rising' ? '↑ Rising distance' : drift.state === 'falling' ? '↓ Falling distance' : '→ Stable'}</strong></div>
      <div><ShieldCheck size={20}/><span>Drift delta (local)</span><strong>{drift.delta == null ? '—' : `${drift.delta > 0 ? '+':''}${num(drift.delta)}`}</strong></div>
    </div>
    <p className="kgx-note">Drift is a comparison of recent vs earlier <em>owner-declared</em> scores, not a future risk forecast or an authentication verdict.</p>
    <div className="kgx-grid">
      <article className="kgx-cockpit-panel kgx-wide">
        <header><BarChart3 size={20}/><div><h3>Trust Constellation</h3><p>Tap a real score to investigate its complete decision context.</p></div></header>
        <TrustConstellation points={points} threshold={threshold} selectedIndex={selectedIndex} setSelectedIndex={setSelectedIndex} limit={limit}/>
      </article>
      <article className="kgx-cockpit-panel">
        <header><ShieldAlert size={20}/><div><h3>Forensic Replay Cinema</h3><p>Scrub through actual server decisions.</p></div></header>
        <ForensicCinema points={points} selectedIndex={selectedIndex} setSelectedIndex={setSelectedIndex} threshold={threshold}/>
      </article>
      <article className="kgx-cockpit-panel">
        <header><FlaskConical size={20}/><div><h3>Calibration Arena</h3><p>Explore the FAR / FRR research frontier.</p></div></header>
        <CalibrationArena study={study} threshold={threshold} />
      </article>
      <article className="kgx-cockpit-panel kgx-small">
        <header><Fingerprint size={20}/><div><h3>Rhythm Spectrum</h3><p>Live key-hold intensity distribution.</p></div></header>
        <div className="kgx-spectrum" role="img" aria-label="Local histogram of relative key hold lengths from the latest observed typing window">
          {histogram.map((v,i)=><div key={i} title={`Band ${i+1}: ${v} holds`}><i style={{height:`${Math.max(5,100*v/Math.max(1,...histogram))}%`}}/><small>{i+1}</small></div>)}
        </div>
        <p className="kgx-note">No characters or raw keystrokes are retained by this graph. It is a local display, not an identity classifier.</p>
      </article>
    </div>
    <div className="kgx-bottom-caveat"><ShieldAlert size={20}/><p>Security note: Research-only UI. The backend still owns the actual login, policy thresholds,
       re-verification and logout. Local records and self-declared labels can be edited by the browser owner;
       exporting a SHA-256 checksum does not certify their authenticity.</p></div>
  </section>;
}
