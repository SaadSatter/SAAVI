"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Fingerprint, Route, Workflow } from "lucide-react";
import { useStudio } from "@/lib/studio";
import { callTokens, estimateCall } from "@/lib/metrics";
import type { ActionId, ModelCall, Run } from "@/lib/schema";
import { getComponent, kinds, type ComponentId } from "@/components/architecture-model";
import { countLabel, dollars, durationLabel, ExplorerHeader, Status } from "@/components/explorer-ui";

const modelComponents: ComponentId[] = ["correctness","security","repair","verify","generalist"];
const stages: ComponentId[] = ["controller","snapshot","baseline","consolidation","calibration","sandbox","publication","reporting","github"];
const actions: Partial<Record<ComponentId, ActionId[]>> = {
  controller:["run_start","deadline"], snapshot:["load"], baseline:["baseline"], correctness:["review_correctness"],
  security:["review_security"], consolidation:["consolidation"], calibration:["calibration","eligibility"],
  repair:["propose","repair_feedback"], sandbox:["apply","discard","after_test","final_test"],
  verify:["verify"], publication:["publish"], reporting:["run"], generalist:["review_generalist"],
};

function matchesCall(id: ComponentId, call: ModelCall) {
  const verification = call.agent?.startsWith("verify") || call.promptVersion?.endsWith("+verify-v1");
  if (verification) return id === "verify";
  return call.agent !== undefined && (getComponent(id).modelRoles?.includes(call.agent) ?? false);
}

function matchingOutput(id: ComponentId, run: Run): number | undefined {
  if (id === "verify") return run.verifications.length || undefined;
  if (id === "repair") return run.repairs.length ? run.repairs.filter(repair => repair.outcome === "validated").length : undefined;
  if (id === "correctness" || id === "security" || id === "generalist") {
    return run.findings?.filter(finding => finding.reviewers.includes(id)).length;
  }
  return undefined;
}

function ComponentCard({ id }: { id: ComponentId }) {
  const item = getComponent(id);
  const Icon = item.icon;
  return <Link className={`panel ex-agent-card ex-kind-${item.kind}`} href={`/agents/${id}`}>
    <div className="ex-card-top"><span className="ex-inspector-icon"><Icon size={20} aria-hidden /></span><ChevronRight size={18} aria-hidden /></div>
    <h3>{item.name}</h3><p>{item.summary}</p>
    <span className="ex-inline-tag">{item.implementation}</span>
  </Link>;
}

export function AgentsIndex() {
  return <div className="ex-page">
    <ExplorerHeader eyebrow="System components" title="Agent Explorer" description="Inspect reviewer roles, model-call telemetry, and the deterministic steps that govern when a change can be retained." />
    <div className="ex-section-title"><Fingerprint size={18} aria-hidden /><h2>Model-powered roles</h2></div>
    <div className="ex-agent-grid">{modelComponents.map(id => <ComponentCard key={id} id={id} />)}</div>
    <div className="ex-section-title"><Workflow size={18} aria-hidden /><h2>Orchestration and boundaries</h2></div>
    <div className="ex-agent-grid">{stages.map(id => <ComponentCard key={id} id={id} />)}</div>
  </div>;
}

export function AgentProfile({ id }: { id: ComponentId }) {
  const {dataset, source} = useStudio();
  const item = getComponent(id);
  const Icon = item.icon;
  const calls = source === "benchmark"
    ? dataset.benchmarks.flatMap(benchmark => benchmark.trials.flatMap(trial => (trial.calls ?? []).filter(call => matchesCall(id, call)).map(call => ({
      call, label:`${trial.caseId} · ${trial.condition} · ${trial.index}`, href:"/evaluation", key:`${benchmark.id}-${trial.caseId}-${trial.condition}-${trial.index}-${call.index}`,
    }))))
    : dataset.runs.flatMap(run => run.calls.filter(call => matchesCall(id, call)).map(call => ({
      call, label:run.id, href:`/runs/${run.id}`, key:`${run.id}-${call.index}`,
    })));
  const events = dataset.runs.flatMap(run => run.events.filter(event => actions[id]?.includes(event.action)));
  const costs = calls.map(({call}) => estimateCall(call,source)).filter((value): value is number => value !== undefined);
  const tokens = calls.map(({call}) => callTokens(call)).filter((value): value is number => value !== undefined);
  const times = calls.map(({call}) => call.latencyMs).filter((value): value is number => value !== undefined);
  const observedOutput = dataset.runs.map(run => matchingOutput(id,run)).filter((value): value is number => value !== undefined);
  const outputLabel = id === "repair" ? "Validated repairs" : id === "verify" ? "Recorded verdicts" : "Attributed findings";
  const versions = new Set(calls.map(({call}) => call.promptVersion).filter(Boolean));
  const models = new Set(calls.filter(({call}) => call.model).map(({call}) => [call.provider,call.model,call.effort ? `${call.effort} effort` : undefined].filter(Boolean).join(" · ")));

  return <div className={`ex-page ex-kind-${item.kind}`}>
    <Link className="ex-back" href="/agents"><ChevronLeft size={17} aria-hidden /> All components</Link>
    <ExplorerHeader eyebrow={kinds[item.kind]} title={item.name} description={item.summary}>
      <span className="ex-inline-tag">{item.implementation}</span>
      <Link className="button button-secondary" href="/architecture"><Route size={16} aria-hidden /> Architecture</Link>
    </ExplorerHeader>
    <section className="ex-stat-grid" aria-label="Component telemetry">
      <div className="panel ex-stat"><span>{item.modelRoles ? "Observed model calls" : "Recorded audit events"}</span><strong>{countLabel(item.modelRoles ? calls.length : events.length)}</strong><small>Selected data source</small></div>
      {item.modelRoles && <>
        <div className="panel ex-stat"><span>Recorded tokens</span><strong>{countLabel(tokens.length ? tokens.reduce((sum, value) => sum+value,0) : undefined)}</strong><small>{tokens.length} of {calls.length} calls measured</small></div>
        <div className="panel ex-stat"><span>Estimated API cost</span><strong>{dollars(costs.length ? costs.reduce((sum, value) => sum+value,0) : undefined)}</strong><small>{costs.length} of {calls.length} calls priced{source === "demo" ? " · illustrative" : ""}</small></div>
        <div className="panel ex-stat"><span>Average call latency</span><strong>{durationLabel(times.length ? times.reduce((sum, value) => sum+value,0)/times.length : undefined)}</strong><small>{times.length} of {calls.length} calls measured</small></div>
        {["correctness","security","generalist","repair","verify"].includes(id) && <div className="panel ex-stat"><span>{outputLabel}</span><strong>{countLabel(observedOutput.length ? observedOutput.reduce((sum, value) => sum+value,0) : undefined)}</strong><small>{observedOutput.length} run records with attributable output</small></div>}
      </>}
    </section>
    <div className="ex-detail-grid">
      <section className="panel ex-detail-panel">
        <h2><Icon size={18} aria-hidden /> Contracts and behavior</h2>
        <dl className="ex-inspector-list">
          <div><dt>Input contract</dt><dd>{item.input}</dd></div>
          <div><dt>Output contract</dt><dd>{item.output}</dd></div>
          <div><dt>Trust boundary</dt><dd>{item.trust}</dd></div>
          <div><dt>Resource constraints</dt><dd>{item.constraints}</dd></div>
          <div><dt>Failure handling</dt><dd>{item.failure}</dd></div>
          <div><dt>Relationships</dt><dd>{item.relationship}</dd></div>
        </dl>
      </section>
      <section className="panel ex-detail-panel">
        <h2><Fingerprint size={18} aria-hidden /> {item.modelRoles ? "Execution configuration" : "Audit coverage"}</h2>
        {item.modelRoles ? <dl className="ex-inspector-list">
          <div><dt>Model and effort observed</dt><dd>{models.size ? [...models].join("; ") : "No recorded model configuration in this source."}</dd></div>
          <div><dt>Prompt versions observed</dt><dd>{versions.size ? [...versions].join(", ") : "No recorded versions in this source."}</dd></div>
          <div><dt>Core prompt version</dt><dd><code>{item.prompt ?? "Unavailable"}</code></dd></div>
        </dl> : <p className="ex-muted">This component records controller events where available. Duration, token usage, and cost are shown for model calls.</p>}
      </section>
    </div>
    {item.modelRoles && <section className="panel ex-detail-panel">
      <h2>Recorded calls</h2>
      {calls.length ? <div className="table-scroll"><table className="studio-table">
        <thead><tr><th scope="col">{source === "benchmark" ? "Trial" : "Run"}</th><th scope="col">Call</th><th scope="col">Model</th><th scope="col">Tokens</th><th scope="col">Duration</th><th scope="col">Outcome</th></tr></thead>
        <tbody>{calls.map(({call,label,href,key}) => <tr key={key}>
          <td><Link href={href}>{label}</Link></td><td>{call.index}</td><td>{call.model ?? "Unknown"}</td><td>{countLabel(callTokens(call))}</td>
          <td>{durationLabel(call.latencyMs)}</td><td><Status value={call.outcome} /></td>
        </tr>)}</tbody>
      </table></div> : <p className="ex-muted">No call records for this role in the selected data source.</p>}
    </section>}
  </div>;
}
