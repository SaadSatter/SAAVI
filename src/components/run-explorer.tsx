"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import {
  Activity, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Clock3, FileSearch,
  Filter, FlaskConical, GitBranch, GitCommitHorizontal, GitPullRequest, Hammer, Layers3,
  RotateCcw, ShieldCheck, Workflow, Zap,
} from "lucide-react";
import { callTokens, estimateCall, runCost, runTokens, validatedRepairs } from "@/lib/metrics";
import type { ActionId, AgentId, AuditEvent, Run } from "@/lib/schema";
import { useStudio } from "@/lib/studio";
import { countLabel, dollars, durationLabel, EmptyExplorer, ExplorerHeader, Status, utc } from "@/components/explorer-ui";

const actionLabels: Record<ActionId,string> = {
  run_start:"Run started", load:"Repository snapshot", baseline:"Baseline validation", model_call:"Model call",
  review_correctness:"Correctness review", review_security:"Security review", review_generalist:"Combined generalist review", review_style:"Style review", injection_guard:"Prompt-injection guard",
  finding_rejected:"Finding rejected", consolidation:"Findings consolidation", calibration:"Confidence calibration",
  eligibility:"Repair eligibility", repair_feedback:"Retry feedback", propose:"Patch proposal", apply:"Patch application",
  after_test:"After-change test", verify:"Reviewer verification", discard:"Rollback", retain:"Patch retained",
  final_test:"Final checkout test", publish:"Publication", deadline:"Run deadline", run:"Final reporting",
};

const agentLabels: Record<AgentId,string> = {
  generalist:"Generalist", correctness:"Correctness reviewer", security:"Security reviewer", repair:"Repair agent",
  assessor:"Consolidation assessor", verify:"Reviewer verification", verify_correctness:"Correctness verification",
  verify_security:"Security verification", verify_generalist:"Generalist verification",
};
const inferredAgents: Partial<Record<ActionId,AgentId>> = {
  review_correctness:"correctness", review_security:"security", review_generalist:"generalist",
  propose:"repair", repair_feedback:"repair", verify:"verify",
};
const repairsReasons: Record<NonNullable<Run["repairs"][number]["reason"]>,string> = {
  test_failed:"After-change tests failed", verification_failed:"Originating reviewer rejected the patch", apply_failed:"Patch application failed",
  invalid_proposal:"Proposal validation failed", rejected:"The controller recorded a rejected attempt",
};
const attention = ["failed","error","timeout","blocked","rejected","unsupported","push_failed","head_changed","proposal_failed","exceeded","budget_exhausted","provider_error","malformed","malformed_response"];
const checks: ActionId[] = ["baseline","after_test","final_test","verify"];
const repairTypes: ActionId[] = ["propose","apply","retain","discard","repair_feedback"];

function auditAgent(event: AuditEvent) {
  return event.agent ?? inferredAgents[event.action];
}

function eventIcon(action: ActionId) {
  if (checks.includes(action)) return action === "verify" ? ShieldCheck : FlaskConical;
  if (action === "discard") return RotateCcw;
  if (repairTypes.includes(action)) return Hammer;
  if (action === "model_call" || action.startsWith("review_")) return Zap;
  if (action === "load" || action === "publish") return GitBranch;
  return Activity;
}

function chronological(a:Run,b:Run) {
  return (b.startedAt ? Date.parse(b.startedAt) : -Infinity) - (a.startedAt ? Date.parse(a.startedAt) : -Infinity);
}

export function RunsIndex() {
  const {dataset} = useStudio();
  const [repository, setRepository] = useState("");
  const [status, setStatus] = useState("");
  const repos = new Map(dataset.repositories.map(repo => [repo.id,repo.alias]));
  const validRepo = repos.has(repository) ? repository : "";
  const matching = dataset.runs.filter(run => (!validRepo || run.repoId === validRepo) && (!status || run.status === status)).sort(chronological);
  return <div className="ex-page">
    <ExplorerHeader eyebrow="Execution telemetry" title="Run Explorer" description="Investigate individual executions from repository load to audit report." />
    <section className="panel ex-run-list">
      <div className="ex-panel-heading">
        <div><h2><Layers3 size={18} aria-hidden /> Review runs</h2><p>{matching.length} of {dataset.runs.length} recorded runs</p></div>
        <div className="ex-filter-row">
          <label><span>Repository</span><select value={validRepo} onChange={event => setRepository(event.target.value)}>
            <option value="">All repositories</option>
            {dataset.repositories.map(repo => <option value={repo.id} key={repo.id}>{repo.alias}</option>)}
          </select></label>
          <label><span>Run status</span><select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">All statuses</option><option value="complete">Complete</option><option value="partial">Partial</option><option value="blocked">Blocked</option><option value="failed">Failed</option>
          </select></label>
        </div>
      </div>
      {matching.length ? <div className="table-scroll">
        <table className="studio-table">
          <thead><tr><th scope="col">Run</th><th scope="col">Repository</th><th scope="col">Status</th><th scope="col">Started</th><th scope="col">Duration</th><th scope="col">Tokens</th><th scope="col">Est. cost</th></tr></thead>
          <tbody>{matching.map(run => <tr key={run.id}>
            <td><Link className="ex-run-link" href={`/runs/${run.id}`}>{run.id}<ChevronRight size={14} aria-hidden /></Link></td>
            <td>{repos.get(run.repoId) ?? "Unknown"}{run.pr !== undefined && <span className="ex-pr-index"> #{run.pr}</span>}</td><td><Status value={run.status} /></td>
            <td>{utc(run.startedAt)}</td><td>{durationLabel(run.durationMs)}</td><td>{countLabel(runTokens(run))}</td><td>{dollars(runCost(run))}</td>
          </tr>)}</tbody>
        </table>
      </div> : <div className="ex-list-empty">
        <p>{dataset.runs.length ? "No runs match the selected filters." : "No review runs are available in this data source."}</p>
        {dataset.runs.length ? <button className="button button-secondary" type="button" onClick={() => {setRepository("");setStatus("");}}>Clear filters</button>
          : <Link className="button button-secondary" href="/docs">Open import docs</Link>}
      </div>}
    </section>
  </div>;
}

function Timeline({ events, startedAt }: { events:AuditEvent[]; startedAt?:string }) {
  const [agent, setAgent] = useState("");
  const [action, setAction] = useState("");
  const [onlyAttention, setOnlyAttention] = useState(false);
  const indexed = useMemo(() => events.map((event,index) => ({event,index,time:Date.parse(event.timestamp)})).sort((a,b) => a.time-b.time || a.index-b.index),[events]);
  const agents = [...new Set(events.map(auditAgent).filter((value): value is AgentId => value !== undefined))];
  const actions = [...new Set(events.map(event => event.action))];
  const filtered = indexed.filter(({event}) => (!agent || auditAgent(event) === agent) && (!action || event.action === action) && (!onlyAttention || attention.includes(event.outcome)));
  const firstTime = indexed.at(0)?.time;
  const endTime = indexed.at(-1)?.time;
  const reference = startedAt ? Date.parse(startedAt) : undefined;
  const origin = firstTime !== undefined && reference !== undefined ? Math.min(firstTime, reference) : firstTime;
  const span = origin !== undefined && endTime !== undefined ? endTime-origin : 0;

  return <section className="panel ex-timeline" aria-label="Execution timeline">
    <div className="ex-panel-heading">
      <div><h2><Activity size={19} aria-hidden /> Execution timeline</h2>
        <p>{events.length ? `${filtered.length} of ${events.length} audit events · UTC timestamps` : "No timestamped audit events were provided."}</p></div>
      {events.length > 0 && <div className="ex-filter-row">
        <label><span>Event type</span><select value={action} onChange={event => setAction(event.target.value)}>
          <option value="">All event types</option>{actions.map(value => <option key={value} value={value}>{actionLabels[value]}</option>)}
        </select></label>
        <label><span>Agent</span><select value={agent} onChange={event => setAgent(event.target.value)}>
          <option value="">All agents</option>{agents.map(value => <option key={value} value={value}>{agentLabels[value]}</option>)}
        </select></label>
        <button className="button button-secondary ex-attention-filter" type="button" aria-pressed={onlyAttention} onClick={() => setOnlyAttention(value => !value)}>
          <Filter size={14} aria-hidden /> Needs attention
        </button>
      </div>}
    </div>
    {filtered.length > 0 && <>
      <div className="ex-timeline-axis ex-event-grid" aria-hidden>
        <span>Audit event</span><span>{startedAt && reference === origin ? "Since start" : "Since first event"}</span>
        <span className="ex-time-scale"><span>0 ms</span><span>{durationLabel(span)}</span></span><span>Outcome</span><span/>
      </div>
      <div className="ex-event-list">
        {filtered.map(({event,index,time}) => {
          const Icon = eventIcon(event.action);
          const offset = origin === undefined ? 0 : time-origin;
          const tone = attention.includes(event.outcome) ? "bad" : checks.includes(event.action) ? "cyan" : "violet";
          const role = auditAgent(event);
          return <details className={`ex-event ex-event--${tone}`} key={`${index}-${event.timestamp}`}>
            <summary className="ex-event-grid">
              <span className="ex-event-name"><span className="ex-event-icon"><Icon size={15} aria-hidden /></span>
              <span><strong>{actionLabels[event.action]}</strong>
                {event.attempt !== undefined && <small>Attempt {event.attempt}</small>}
                {event.attempt === undefined && event.action === "model_call" && role && <small>{agentLabels[role]}</small>}
              </span></span>
              <span className="ex-elapsed">+{durationLabel(offset)}</span>
              <span className="ex-event-track" aria-hidden><i style={{"--event-pos":`${span ? offset/span*100 : 0}%`} as CSSProperties} /></span>
              <Status value={event.outcome} />
              <ChevronDown size={15} className="ex-event-chevron" aria-hidden />
            </summary>
            <div className="ex-event-body">
              <dl>
                <div><dt>Audit timestamp</dt><dd><time dateTime={event.timestamp}>{event.timestamp}</time></dd></div>
                <div><dt>Event key</dt><dd><code>{event.action}</code></dd></div>
                {role && <div><dt>Agent</dt><dd>{agentLabels[role]}</dd></div>}
                {event.findingIds?.length ? <div><dt>Findings</dt><dd>{event.findingIds.join(", ")}</dd></div> : null}
                {event.patchIds?.length ? <div><dt>Patches</dt><dd>{event.patchIds.join(", ")}</dd></div> : null}
              </dl>
            </div>
          </details>;
        })}
      </div>
    </>}
    {events.length > 0 && filtered.length === 0 && <div className="ex-list-empty">No events match the selected filters. <button className="button button-secondary" type="button" onClick={() => {setAction("");setAgent("");setOnlyAttention(false);}}>Clear filters</button></div>}
  </section>;
}

function SummaryCards({run}: {run:Run}) {
  return <section className="ex-stat-grid" aria-label="Run summary">
    <div className="panel ex-stat"><span><Clock3 size={16} aria-hidden /> Duration</span><strong>{durationLabel(run.durationMs)}</strong><small>Reported execution time</small></div>
    <div className="panel ex-stat"><span><Zap size={16} aria-hidden /> Total tokens</span><strong>{countLabel(runTokens(run))}</strong><small>{run.callCount !== undefined ? `${countLabel(run.callCount)} model calls` : `${run.calls.length} call records`}</small></div>
    <div className="panel ex-stat"><span><Activity size={16} aria-hidden /> Estimated API cost</span><strong>{dollars(runCost(run))}</strong><small>{run.source === "demo" ? "Illustrative estimate" : "Model pricing estimate"}</small></div>
    <div className="panel ex-stat"><span><FileSearch size={16} aria-hidden /> Reported findings</span><strong>{countLabel(run.findings?.length)}</strong><small>Includes unverified suggestions</small></div>
    <div className="panel ex-stat"><span><CircleCheck size={16} aria-hidden /> Validated repairs</span><strong>{run.repairs.length ? countLabel(validatedRepairs(run)) : "—"}</strong><small>Recorded retained attempts</small></div>
  </section>;
}

function RepairCards({run}: {run:Run}) {
  return <section className="panel ex-detail-panel">
    <h2><Hammer size={18} aria-hidden /> Repair attempts</h2>
    {run.repairs.length ? <div className="ex-repairs">
      {run.repairs.map(repair => <article key={repair.id} className={`ex-repair-card${attention.includes(repair.outcome) ? " is-rejected" : ""}`}>
        <div className="ex-repair-heading"><h3>{repair.attempt !== undefined ? `Attempt ${repair.attempt}` : repair.id}</h3><Status value={repair.outcome} /></div>
        {repair.attempt !== undefined && <code>{repair.id}</code>}
        {repair.reason && <p>{repairsReasons[repair.reason]}</p>}
        <ul>
          {repair.testOutcome && <li><FlaskConical size={15} aria-hidden />After-change test<span>{repair.testOutcome}</span></li>}
          {repair.rollback && <li><RotateCcw size={15} aria-hidden />Rollback<span>{repair.rollback === "reported" ? "Recorded" : "Failed"}</span></li>}
          {repair.findingIds.length > 0 && <li><FileSearch size={15} aria-hidden />Findings<span>{repair.findingIds.join(", ")}</span></li>}
        </ul>
      </article>)}
    </div> : <p className="ex-muted">No repair attempts were recorded.</p>}
    {run.source === "demo" && run.id === "run-1042" && run.repairs.some(repair => repair.id === "P-2" && repair.outcome === "validated") && <details className="ex-diff">
      <summary>Illustrative pagination diff · Attempt 2</summary>
      <pre aria-label="Synthetic before-and-after code change"><code><del>- const nextPage = page &lt;= lastPage ? page + 1 : null;</del><ins>+ const nextPage = page &lt; lastPage ? page + 1 : null;</ins></code></pre>
    </details>}
  </section>;
}

function Validation({run}: {run:Run}) {
  return <div className="ex-detail-grid">
    <section className="panel ex-detail-panel">
      <h2><FlaskConical size={18} aria-hidden /> Validation results</h2>
      {run.tests.length ? <div className="table-scroll"><table className="studio-table">
        <thead><tr><th scope="col">Check</th><th scope="col">Result</th><th scope="col">Collected</th><th scope="col">Exit code</th><th scope="col">Duration</th></tr></thead>
        <tbody>{run.tests.map((test,index) => <tr key={index}>
          <td>{index === 0 ? "Baseline" : index === run.tests.length-1 ? "Last recorded check" : `Check ${index+1}`}</td><td><Status value={test.outcome} /></td>
          <td>{countLabel(test.collected)}</td><td>{test.exitCode ?? "Unknown"}</td><td>{durationLabel(test.durationMs)}</td>
        </tr>)}</tbody>
      </table></div> : <p className="ex-muted">No test results were provided.</p>}
    </section>
    <section className="panel ex-detail-panel">
      <h2><ShieldCheck size={18} aria-hidden /> Reviewer verdicts</h2>
      {run.verifications.length ? <div className="table-scroll"><table className="studio-table">
        <thead><tr><th scope="col">Finding</th><th scope="col">Reviewer</th><th scope="col">Patch</th><th scope="col">Verdict</th></tr></thead>
        <tbody>{run.verifications.map((verification,index) => <tr key={index}>
          <td><code>{verification.findingId}</code></td><td>{verification.reviewer}</td><td>{verification.patchId ?? "Unknown"}</td>
          <td><Status value={verification.supported ? "supported" : "unsupported"} /></td>
        </tr>)}</tbody>
      </table></div> : <p className="ex-muted">No reviewer verdicts were provided.</p>}
    </section>
  </div>;
}

function Findings({run}: {run:Run}) {
  return <section className="panel ex-detail-panel">
    <h2><FileSearch size={18} aria-hidden /> Findings</h2>
    <p className="ex-muted">Finding status reflects the recorded review decision. A suggestion is unverified.</p>
    {run.findings?.length ? <div className="table-scroll"><table className="studio-table">
      <thead><tr><th scope="col">Finding</th><th scope="col">Severity</th><th scope="col">Reviewers</th><th scope="col">Confidence</th><th scope="col">Status</th></tr></thead>
      <tbody>{run.findings.map(finding => <tr key={finding.id}>
        <td><code>{finding.id}</code></td><td><span className={`ex-severity ex-severity--${finding.severity}`}>{finding.severity}</span></td>
        <td>{finding.reviewers.join(", ") || "Unknown"}</td>
        <td>{finding.confidence !== undefined ? `${(finding.confidence*100).toFixed(1)}%` : "Unknown"}{finding.band ? ` · ${finding.band}` : ""}</td>
        <td><Status value={finding.status} /></td>
      </tr>)}</tbody>
    </table></div> : <p className="ex-muted">{run.findings ? "The run reported zero findings." : "Finding records were unavailable."}</p>}
  </section>;
}

function modelTotal(run:Run, key:"input"|"output"|"cachedInput"|"reasoning") {
  const values = run.calls.map(call => call.usage?.[key]);
  if (values.length === 0 || values.some(value => value === undefined) || (run.callCount !== undefined && run.callCount !== values.length)) return undefined;
  return values.reduce<number>((sum, value) => sum+(value ?? 0),0);
}

function ModelCalls({run}: {run:Run}) {
  return <section className="panel ex-detail-panel">
    <h2><Zap size={18} aria-hidden /> Model calls and token accounting</h2>
    <dl className="ex-model-metrics">
      <div><dt>Input tokens</dt><dd>{countLabel(modelTotal(run,"input"))}</dd></div>
      <div><dt>Cached input</dt><dd>{countLabel(modelTotal(run,"cachedInput"))}</dd></div>
      <div><dt>Output tokens</dt><dd>{countLabel(modelTotal(run,"output"))}</dd></div>
      <div><dt>Reasoning tokens</dt><dd>{countLabel(modelTotal(run,"reasoning"))}</dd></div>
    </dl>
    <p className="ex-muted">Cached input and reasoning are included within input and output totals respectively.</p>
    {run.calls.length > 0 ? <div className="table-scroll"><table className="studio-table">
      <thead><tr><th scope="col">Call</th><th scope="col">Role</th><th scope="col">Model configuration</th><th scope="col">Prompt version</th><th scope="col">Tokens</th><th scope="col">Latency</th><th scope="col">Est. cost</th><th scope="col">Outcome</th></tr></thead>
      <tbody>{run.calls.map(call => <tr key={call.index}>
        <td>{call.index}</td><td>{call.agent ? agentLabels[call.agent] : "Unknown"}</td>
        <td>{call.model ?? "Unknown"}{call.effort && ` · ${call.effort}`}</td><td>{call.promptVersion ?? "Unknown"}</td>
        <td>{countLabel(callTokens(call))}</td><td>{durationLabel(call.latencyMs)}</td><td>{dollars(estimateCall(call,run.source))}</td><td><Status value={call.outcome} /></td>
      </tr>)}</tbody>
    </table></div> : <p className="ex-muted">No per-call records were provided.</p>}
  </section>;
}

function RunFacts({run}: {run:Run}) {
  return <div className="ex-detail-grid">
    <section className="panel ex-detail-panel">
      <h2><Workflow size={18} aria-hidden /> Execution configuration</h2>
      <dl className="ex-inspector-list">
        <div><dt>Review condition</dt><dd>{run.condition === "dual" ? "Dual-specialist" : run.condition === "generalist" ? "Single generalist" : run.condition === "combined_generalist" ? "Combined generalist (final)" : "Unknown"}</dd></div>
        <div><dt>Provider and model</dt><dd>{[run.provider,run.model].filter(Boolean).join(" / ") || "Unknown"}</dd></div>
        <div><dt>Reasoning effort</dt><dd>{run.effort ?? "Unknown"}</dd></div>
        <div><dt>Configuration version</dt><dd>{run.configVersion ?? "Unknown"}</dd></div>
        {run.budget && <div><dt>Budget ceilings</dt><dd>{countLabel(run.budget.calls)} calls · {countLabel(run.budget.tokens)} tokens · {durationLabel(run.budget.durationMs)} · {countLabel(run.budget.attempts)} repair attempts</dd></div>}
      </dl>
    </section>
    <section className="panel ex-detail-panel">
      <h2><GitCommitHorizontal size={18} aria-hidden /> Publication</h2>
      {run.publication ? <dl className="ex-inspector-list">
        <div><dt>Outcome</dt><dd><Status value={run.publication.outcome} /></dd></div>
        {run.publication.commitSha && <div><dt>Published commit</dt><dd><code>{run.publication.commitSha}</code></dd></div>}
      </dl> : <p className="ex-muted">No publication record was provided.</p>}
    </section>
  </div>;
}

export function RunExplorer({id}: {id:string}) {
  const {dataset} = useStudio();
  const run = dataset.runs.find(record => record.id === id);
  const repo = dataset.repositories.find(record => record.id === run?.repoId);
  return <div className="ex-page">
    <Link className="ex-back" href="/runs"><ChevronLeft size={17} aria-hidden /> All runs</Link>
    {run ? <>
      <ExplorerHeader eyebrow="Execution details" title={run.id} description={`${repo?.alias ?? "Unknown repository"} · ${utc(run.startedAt)}`}>
        <Status value={run.status} />
        {run.pr !== undefined && <span className="ex-inline-tag"><GitPullRequest size={15} aria-hidden /> PR #{run.pr}</span>}
      </ExplorerHeader>
      {run.headSha && <p className="ex-revision"><GitCommitHorizontal size={16} aria-hidden /> Head revision <code>{run.headSha}</code></p>}
      <SummaryCards run={run}/>
      <Timeline key={run.id} events={run.events} startedAt={run.startedAt} />
      <RepairCards run={run} />
      <Validation run={run} />
      <Findings run={run} />
      <ModelCalls run={run} />
      <RunFacts run={run} />
    </> : <EmptyExplorer title="Run unavailable"><p>This run is unavailable in the selected data source. Use the source selector or open the run list.</p><Link className="button button-secondary" href="/runs">Browse runs</Link></EmptyExplorer>}
  </div>;
}
