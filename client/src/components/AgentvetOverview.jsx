import React from 'react';
import { ArrowUpRight, Activity, Fingerprint, ShieldCheck, ScanFace, ArrowRight, LockKeyhole } from 'lucide-react';
import Overview from './Overview';

/**
 * A visual landing layer that wraps the original Overview unchanged.
 * Live values and all action callbacks continue to come from the existing KeyGuard App.
 */
export default function AgentvetOverview({ user, profile, goEnroll, goMonitor, ...rest }) {
  const enrolled = Boolean(profile?.enrolled);
  const enter = enrolled ? goMonitor : goEnroll;
  return (
    <>
      <section className="av-hero" aria-label="KeyGuard security overview">
        <div className="av-hero-copy">
          <div className="av-kicker"><span className="av-pulse"/> CONTINUOUS AUTHENTICATION PLATFORM <span className="av-kicker-slash">/</span> KEYGUARD</div>
          <h1>Identity is not<br/><span>one moment.</span></h1>
          <p className="av-hero-desc">
            A smarter layer of session security. KeyGuard learns your typing rhythm
            and continuously checks whether the person behind the keyboard still matches.
          </p>
          <div className="av-hero-actions">
            <button className="av-cta" type="button" onClick={enter}>
              {enrolled ? 'Open live monitoring' : 'Create typing profile'} <ArrowUpRight size={18}/>
            </button>
            <div className="av-live-state"><ShieldCheck size={17}/><span>{enrolled ? 'Behavioral profile active' : 'Enrollment required'}</span></div>
          </div>
          <div className="av-hero-caption">BEHAVIORAL SIGNALS <span>→</span> EXPLAINABLE DECISIONS <span>→</span> SECURE SESSIONS</div>
        </div>
        <div className="av-hero-art" aria-hidden="true">
          <div className="av-orbit av-orbit-outer"/>
          <div className="av-orbit av-orbit-middle"/>
          <div className="av-orbit av-orbit-inner"/>
          <div className="av-sweep"/>
          <div className="av-center-mark"><Fingerprint size={55} strokeWidth={1.1}/></div>
          <div className="av-orbit-point av-point-one"/><div className="av-orbit-point av-point-two"/>
          <div className="av-art-label av-art-label-top">SIGNAL / 001<span>KEYSTROKE RHYTHM</span></div>
          <div className="av-art-label av-art-label-bottom">STATUS<span>{enrolled ? 'PROFILE ENROLLED' : 'AWAITING PROFILE'}</span></div>
          <div className="av-art-corner">CONTINUOUS TRUST / KEYGUARD</div>
        </div>
      </section>

      <div className="av-feature-strip" aria-label="How KeyGuard works">
        <div><span className="av-feature-number">01 /</span><Fingerprint size={22}/><div><strong>Enroll your rhythm</strong><small>Build a personal typing baseline</small></div></div>
        <div><span className="av-feature-number">02 /</span><Activity size={22}/><div><strong>Analyze continuously</strong><small>Compare live timing windows</small></div></div>
        <div><span className="av-feature-number">03 /</span><LockKeyhole size={22}/><div><strong>Respond to risk</strong><small>Log, re-verify, or end sessions</small></div></div>
      </div>
      <div className="av-data-header"><div><span>YOUR WORKSPACE / LIVE DATA</span><h2>Security overview</h2></div><span className="av-data-note">Original KeyGuard dashboard · connected to your account</span></div>
      <div className="av-original-overview">
        <Overview user={user} profile={profile} goEnroll={goEnroll} goMonitor={goMonitor} {...rest}/>
      </div>
    </>
  );
}
