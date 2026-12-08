import React from 'react';
import { Activity, ArrowRight, CircleAlert, Fingerprint, ShieldCheck, TrendingUp } from 'lucide-react';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend } from 'chart.js';
import { Button, EventTable, InfoTile, RiskPill, SectionHead } from './Shared';
import { formatDate } from '../lib/constants';
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend);

export default function Overview({ user, dashboard, profile, goEnroll, goMonitor }) {
  const events = dashboard?.events || [];
  const scored = events.filter(e => e.score != null).slice(0, 30).reverse();
  const good = events.filter(e => e.risk === 'low').length;
  const flagged = events.filter(e => e.risk === 'high' || e.risk === 'medium').length;
  const chartData = {
    labels: scored.map(e => new Date(e.date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })),
    datasets: [{ label: 'Normalized distance', data: scored.map(e => e.score), fill: true, borderColor: '#7d91ff', backgroundColor: 'rgba(104,119,255,.12)', pointRadius: 3, pointBackgroundColor: '#a7b3ff', borderWidth: 2, tension: .35 }]
  };
  const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
    scales: { x: { grid: { display: false }, ticks: { color: '#8c9ab5', maxTicksLimit: 7 } },
      y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,.1)' }, ticks: { color: '#8c9ab5' } } } };
  return <div><div className="welcome-row"><div><span className="eyebrow">SECURITY OVERVIEW</span><h2>Welcome back, {user.name.split(' ')[0]} <span className="wave">✦</span></h2><p>Here's what is happening with your account's security.</p></div><span className="overview-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div>
    <div className="four-col metrics-grid"><InfoTile icon={Fingerprint} label="Behavior profile" value={profile?.enrolled ? 'Active' : 'Pending'} sub={profile?.enrolled ? 'Baseline successfully created' : 'Enrollment not completed'}/>
      <InfoTile icon={Activity} label="Analyzed windows" value={dashboard?.monitoredWindows ?? '—'} sub="During your account history"/>
      <InfoTile icon={ShieldCheck} label="Low-risk windows" value={good} sub="In recent activity"/>
      <InfoTile icon={CircleAlert} label="Flagged windows" value={flagged} sub="Medium or high risk (recent)"/></div>
    {!profile?.enrolled && <div className="cta-banner"><div className="cta-symbol"><Fingerprint size={31}/></div><div><strong>Set up your behavioral identity</strong><p>Complete five typing repetitions to activate continuous authentication monitoring.</p></div><Button onClick={goEnroll}>Enroll now <ArrowRight size={16}/></Button></div>}
    <div className="two-col dashboard-layout"><div className="panel chart-panel"><div className="panel-heading"><div><h3><TrendingUp size={20}/> Session distance history</h3><p>Lower scores mean a closer match to your baseline</p></div><span className="step-chip">Last 30 scored windows</span></div>
      <div className="chart-wrap">{scored.length ? <Line data={chartData} options={chartOptions}/> : <div className="empty-chart"><Activity size={29}/><strong>No scoring history yet</strong><p>Use the monitoring workspace to begin tracking your session.</p><Button variant="secondary" onClick={goMonitor}>Start monitoring <ArrowRight size={15}/></Button></div>}</div>
    </div><div className="panel account-panel"><div className="panel-heading"><h3><ShieldCheck size={19}/> Session health</h3></div><div className="account-shield"><ShieldCheck size={43}/></div>
      <div className="current-status"><span>Latest assessed risk</span><RiskPill risk={dashboard?.sessionRisk || 'none'}/></div>
      <div className="account-detail"><span>Typing profile</span><strong>{profile?.enrolled ? 'Enrolled' : 'Not enrolled'}</strong></div>
      <div className="account-detail"><span>Samples in baseline</span><strong>{profile?.collected ?? 0} / 5</strong></div>
      <div className="account-detail"><span>Last profile update</span><strong>{formatDate(profile?.updatedAt)}</strong></div>
      <div className="privacy-callout"><ShieldCheck size={18}/><span>This is a research prototype. Behavior analysis supplements password login, never replaces it.</span></div>
    </div></div>
    <div className="panel mt-20"><div className="panel-heading"><h3><Activity size={19}/> Recent risk events</h3><span className="step-chip">Latest 6</span></div><EventTable events={events.slice(0, 6)}/></div>
  </div>;
}
