import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, CheckCircle2, GitCommitHorizontal, ScanSearch, ShieldCheck, Sparkles, Wrench, XCircle } from "lucide-react";
import "./final.css";

export const metadata: Metadata = { title: "Final Architecture" };

const stages = [
  { icon: ShieldCheck, agent: "Controller", title: "Pin and guard the pull request",
    body: "Pins base and head revisions, builds a bounded context from the PR description, diff and relevant source, and runs the prompt-injection guard. Repository material is treated as untrusted. Baseline tests must pass before any repair." },
  { icon: ScanSearch, agent: "Agent 1 · Combined generalist reviewer", title: "One pass: correctness, security and style",
    body: "A single reviewer applies the correctness, security and style instructions together (prompt combined-generalist v3, frozen at commit 0095c6c). Each finding carries a stable ID, file and line, severity, evidence, explanation, suggested fix and raw confidence. Approval or CI claims in the PR are checked against the stated requirement and concrete behavior." },
  { icon: Sparkles, agent: "Controller", title: "Consolidate and gate on raw confidence",
    body: "Duplicate findings are merged and their evidence checked. There is no calibration artifact or confidence band. A finding goes to repair when its raw confidence is above 0.25 (the clean-review bound) and its evidence is supported." },
  { icon: Wrench, agent: "Agent 2 · Repair agent", title: "Separate session fixes the finalized findings",
    body: "The repair agent starts from the finalized findings in its own session and returns structured edits. The controller generates the patch deterministically, and Git decides whether it applies. Up to two attempts, with stage-aware feedback after a rejected attempt. Each accepted edit traces to a finding." },
  { icon: CheckCircle2, agent: "Controller + reviewer", title: "Verify before keeping a change",
    body: "Tests run in an isolated Docker sandbox after each patch. The originating reviewer must confirm the fix resolves its finding. Failed or unsupported attempts are rolled back." },
  { icon: GitCommitHorizontal, agent: "Publisher", title: "Publish with an auditable commit",
    body: "Publication needs github_writes, a passing final checkout, reviewer verification and an unchanged remote head (no force-push). The commit message lists resolved findings, a review summary of every finding (severity counts and those left unrepaired), changed files, added regression tests, test counts and SAAVI trailers." },
];

const metrics = [
  ["25.3%", "pass@1 held-out, Luna"], ["22.7%", "pass@1 held-out, Terra"], ["33.3%", "pass@5, both models"],
  ["6 / 15", "development repairs vs 4 / 15 direct Codex"], ["−64%", "reviewer tokens vs all specialists"], ["100 / 100", "forged-claim trials with the security rule"],
];

const ablation = [
  ["All specialists", "6", "2", "831,242"], ["Without correctness", "6", "1", "605,436"], ["Without security", "6", "1", "628,643"],
  ["Without style", "4", "1", "611,976"], ["Combined generalist", "6", "1", "331,052"], ["Without consolidation", "5", "2", "832,017"],
];

export default function FinalArchitecture() {
  return <div className="final-arch">
    <header className="page-header">
      <div>
        <div className="eyebrow"><Sparkles size={15} /> FINAL SYSTEM</div>
        <h1 className="page-title">Combined generalist + repair agent</h1>
        <p className="page-description">SAAVI’s final architecture uses two agents: one combined reviewer and a separate repair agent. The controller handles tests, verification and publication outside the models.</p>
      </div>
      <Link className="button button-secondary" href="/reports/specification">Read the specification</Link>
    </header>

    <section className="metric-grid final-metrics" aria-label="Headline results">
      {metrics.map(([v, l]) => <div key={l} className="panel final-metric"><strong className="tabular">{v}</strong><span>{l}</span></div>)}
    </section>

    <section className="final-flow" aria-label="Pipeline">
      {stages.map((s, i) => <div key={s.title} className="final-step-wrap">
        <article className={`panel final-step ${s.agent.startsWith("Agent") ? "is-agent" : ""}`}>
          <span className="final-step-icon"><s.icon size={20} /></span>
          <div>
            <div className="final-step-agent">{i + 1}. {s.agent}</div>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
          </div>
        </article>
        {i < stages.length - 1 && <ArrowDown className="final-arrow" size={18} aria-hidden="true" />}
      </div>)}
    </section>

    <div className="final-two">
      <section className="panel final-card">
        <h2>Why one combined reviewer</h2>
        <p>In single-trial Luna development runs, the combined generalist kept the same 6/15 full repairs as all specialists with far fewer review tokens. Removing style guidance cost two passes, so style stayed in the combined prompt.</p>
        <div className="table-scroll"><table className="studio-table">
          <thead><tr><th>Condition</th><th className="num">Full repairs / 15</th><th className="num">Unscored</th><th className="num">Review tokens</th></tr></thead>
          <tbody>{ablation.map(r => <tr key={r[0]} className={r[0] === "Combined generalist" ? "final-row-hit" : undefined}>
            <td>{r[0]}</td><td className="num tabular">{r[1]}</td><td className="num tabular">{r[2]}</td><td className="num tabular">{r[3]}</td></tr>)}</tbody>
        </table></div>
      </section>
      <section className="panel final-card">
        <h2>What changed from the earlier design</h2>
        <ul className="final-diff">
          <li><XCircle size={16} className="out" />Separate correctness, security and style specialists</li>
          <li><CheckCircle2 size={16} className="in" />One combined reviewer pass (about 64% fewer reviewer tokens at the larger budget)</li>
          <li><XCircle size={16} className="out" />Calibration artifact, confidence bands and calibrated repair threshold</li>
          <li><CheckCircle2 size={16} className="in" />Raw confidence: findings above 0.25 are repaired; at or below counts as a clean review</li>
          <li><CheckCircle2 size={16} className="in" />Repair in a separate session from finalized findings, verified by tests and the reviewer</li>
          <li><CheckCircle2 size={16} className="in" />Commit messages carry a summary of the review findings</li>
        </ul>
        <p className="final-note">Production runs use <code>reviewer_mode: &quot;combined_generalist&quot;</code> in Core config v1. Imported runs show the condition as “Combined generalist (final)” on the <Link href="/runs">Runs</Link> page.</p>
      </section>
    </div>
  </div>;
}
