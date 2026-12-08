import React, { useEffect, useState } from 'react';
import { Activity, Fingerprint, Shield, Users } from 'lucide-react';
import { api } from '../lib/api';
import { ErrorNote, EventTable, InfoTile, SectionHead } from './Shared';

export default function Admin({ onStepUp }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {api('/dashboard/admin').then(setState).catch(e => {setError(e.message); if(e.status === 428) onStepUp();});}, []);
  return <div><SectionHead eyebrow="06 / ADMINISTRATOR" title="System overview" description="Administrator-only aggregate counts and recent security decisions across users."/>
    <ErrorNote error={error}/>
    <div className="three-col metrics-grid"><InfoTile icon={Users} label="Registered accounts" value={state?.users ?? '—'} sub="In this database"/>
      <InfoTile icon={Fingerprint} label="Enrolled profiles" value={state?.profiles ?? '—'} sub="Active typing baselines"/>
      <InfoTile icon={Activity} label="Evaluation samples" value={state?.evaluations ?? '—'} sub="Opted-in research attempts"/></div>
    <div className="panel mt-20"><div className="panel-heading"><h3><Shield size={19}/> Organization risk stream</h3></div><EventTable events={state?.events || []} admin/></div>
  </div>;
}
