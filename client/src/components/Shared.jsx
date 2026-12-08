import React from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, LoaderCircle } from 'lucide-react';
import { formatDate, formatScore } from '../lib/constants';

export function Button({ children, loading, variant = 'primary', className = '', ...props }) {
  return <button {...props} disabled={loading || props.disabled} className={`btn btn-${variant} ${className}`}>
    {loading && <LoaderCircle size={16} className="spin" />}{children}
  </button>;
}
export function ErrorNote({ error }) {
  return error ? <div role="alert" className="notice error"><AlertCircle size={17} />{error}</div> : null;
}
export function SuccessNote({ children }) {
  return <div className="notice success"><CheckCircle2 size={17} />{children}</div>;
}
export function SectionHead({ eyebrow, title, description, aside }) {
  return <div className="section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2><p>{description}</p></div>{aside && <div>{aside}</div>}</div>;
}
export function RiskPill({ risk = 'none' }) {
  return <span className={`risk-pill risk-${risk}`}><span className="risk-dot" />{risk}</span>;
}
export function InfoTile({ icon: Icon, label, value, sub }) {
  return <div className="metric-card"><div className="metric-head"><span>{label}</span><span className="icon-soft"><Icon size={19}/></span></div><strong>{value}</strong><small>{sub}</small></div>;
}
export function EventTable({ events = [], admin = false }) {
  if (!events.length) return <div className="empty-state"><CheckCircle2 size={26}/><strong>No activity yet</strong><p>Once you submit monitoring windows, results will appear here.</p></div>;
  return <div className="table-scroll"><table><thead><tr>{admin && <th>User</th>}<th>Timestamp</th><th>Distance score</th><th>Risk</th><th>Action</th></tr></thead><tbody>
    {events.map((e) => <tr key={e.id}>{admin && <td><strong>{e.user}</strong><small className="block muted">{e.email}</small></td>}
      <td>{formatDate(e.date)}</td><td className="mono">{formatScore(e.score)}</td><td><RiskPill risk={e.risk}/></td><td><span className="table-action">{e.action}</span></td></tr>)}
  </tbody></table></div>;
}
export function LinkHint({ children, onClick }) { return <button className="text-link" type="button" onClick={onClick}>{children} <ArrowRight size={14}/></button>; }
