import { Activity, Braces, CheckCircle2, CircleAlert, FileText, FlaskConical, GitPullRequest, LockKeyhole, Network, Repeat2, ShieldCheck, TimerReset } from "lucide-react";
import Link from "next/link";
import { LandingCircuit, WorkflowPreview } from "@/components/landing";

export default function Home() {
  return (
    <div className="marketing-home">
      <section className="product-hero">
        <div className="marketing-container hero-grid">
          <div className="hero-content">
            <div className="eyebrow hero-eyebrow"><span />Autonomous code review</div>
            <h1>Code review that doesn’t stop at <em>finding bugs.</em></h1>
            <p className="hero-intro">SAAVI coordinates specialized AI agents to identify defects, propose repairs, validate changes, and deliver auditable reviews.</p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/dashboard"><Activity size={17} />Open Studio</Link>
              <Link className="button button-secondary" href="/architecture"><Network size={17} />Explore architecture</Link>
            </div>
            <div className="hero-provenance"><CheckCircle2 size={16} /><span>Live end-to-end review, repair and publication demonstrated on one PR</span></div>
          </div>
          <LandingCircuit />
        </div>
      </section>

      <section className="overview-band" aria-label="Workflow at a glance">
        <div className="marketing-container overview-items">
          <div><GitPullRequest /><span><strong>Review</strong><small>Independent specialist findings</small></span></div>
          <div><Repeat2 /><span><strong>Repair</strong><small>Bounded proposals and feedback</small></span></div>
          <div><ShieldCheck /><span><strong>Validate</strong><small>Tests and reviewer verification</small></span></div>
          <div><FileText /><span><strong>Report</strong><small>Traceable execution evidence</small></span></div>
        </div>
      </section>

      <section className="marketing-container marketing-section" aria-labelledby="workflow-title">
        <div className="section-heading">
          <div className="eyebrow">The review lifecycle</div>
          <h2 id="workflow-title">A repair earns its way through.</h2>
          <p>Follow an illustrative run from independent review through the validation gates that control publication.</p>
        </div>
        <WorkflowPreview />
      </section>

      <section className="marketing-container marketing-section capabilities-section" aria-labelledby="capabilities-title">
        <div className="section-heading">
          <div className="eyebrow">Built for inspection</div>
          <h2 id="capabilities-title">Every review leaves evidence.</h2>
        </div>
        <div className="capability-grid">
          <Link href="/runs" className="capability-card">
            <div className="value-icon"><TimerReset size={22} /></div>
            <h3>Trace every decision</h3>
            <p>Inspect timestamped review, test, repair, and publication events. Follow retries and see the evidence a run actually recorded.</p>
            <span className="card-link">Inspect runs</span>
          </Link>
          <Link href="/dashboard" className="capability-card">
            <div className="value-icon cyan"><Activity size={22} /></div>
            <h3>Measure resource use</h3>
            <p>Compare token usage, call latency, and estimated API cost across repositories and agents.</p>
            <span className="card-link">View telemetry</span>
          </Link>
          <Link href="/evaluation" className="capability-card">
            <div className="value-icon emerald"><FlaskConical size={22} /></div>
            <h3>Evaluate reliability</h3>
            <p>Compare the generalist and dual-reviewer conditions across repeated trials, hidden-test outcomes, and calibration bands.</p>
            <span className="card-link">Visit Evaluation Lab</span>
          </Link>
        </div>
      </section>

      <section className="marketing-container marketing-section final-sections" aria-label="Reliability and integration">
        <div className="reliability-card">
          <div className="value-icon emerald"><LockKeyhole size={21} /></div>
          <h2>Constrain the run. Preserve the evidence.</h2>
          <ul>
            <li><CheckCircle2 />A passing baseline is required before patching.</li>
            <li><CheckCircle2 />Repair requires supported evidence and frozen calibration.</li>
            <li><CheckCircle2 />Each run allows at most two repair attempts.</li>
            <li><CheckCircle2 />Studio accepts an allowlisted telemetry export.</li>
          </ul>
        </div>
        <div className="reliability-card integration-card">
          <div className="value-icon cyan"><Braces size={21} /></div>
          <div className="tag integration-tag"><CircleAlert size={14} />Proposed GitHub Actions integration</div>
          <h2>Bring review artifacts into Studio.</h2>
          <p>Studio can import a downloaded SAAVI report and audit pair locally. The example workflow documents a future handoff from a GitHub pull request.</p>
          <div className="integration-pipeline"><span>PR event</span><span>→</span><span>Report &amp; audit</span><span>→</span><span>Approved telemetry</span></div>
          <Link href="/docs" className="button button-secondary"><FileText size={17} />Read integration docs</Link>
        </div>
      </section>
    </div>
  );
}
