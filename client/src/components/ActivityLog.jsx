import React from 'react';
import { ClipboardList, LockKeyhole } from 'lucide-react';
import { EventTable, SectionHead } from './Shared';
import { formatDate } from '../lib/constants';

export default function ActivityLog({ dashboard }) {
  return <div><SectionHead eyebrow="04 / ACTIVITY LOG" title="Audit and risk timeline" description="Inspect the decisions and account events recorded for your own sessions."/>
    <div className="panel"><div className="panel-heading"><h3><ClipboardList size={19}/> Keystroke risk decisions</h3><span className="step-chip">Latest 80</span></div><EventTable events={dashboard?.events || []}/></div>
    <div className="panel mt-20"><div className="panel-heading"><h3><LockKeyhole size={19}/> Account authentication log</h3></div>
      {dashboard?.audit?.length ? <div className="timeline-list">{dashboard.audit.map(e => <div className="timeline-entry" key={e.id}><span className="timeline-point"/><div><strong className="capitalize">{e.type.replace('_', ' ')}</strong>{e.detail && <p>{e.detail}</p>}</div><time>{formatDate(e.date)}</time></div>)}</div> : <div className="empty-state">No authentication events.</div>}
    </div></div>;
}
