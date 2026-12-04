"use client";

import Link from "next/link";
import { Activity, CircleDollarSign, Clock3, Cpu, Crosshair, FlaskConical, GitPullRequest, Layers3, Wrench } from "lucide-react";
import { useState } from "react";
import { useStudio } from "@/lib/studio";
import { runCost, runTokens } from "@/lib/metrics";
import type { Run } from "@/lib/schema";
import { agentMetrics, byRecentRun, coverage, dateLabel, duration, measure, money, number, observedDays, ratio, runCallCount, runDirection, statuses, summarize } from "@/components/analytics-data";
import { Distribution, DurationChart, TrendChart } from "@/components/analytics-charts";
import { AnalyticsHeader, EmptyAnalytics, Filter, MetricCard, MissingData, Panel, RunTable } from "@/components/analytics-ui";

const trendOptions = [
  { id: "runs", label: "Runs" },
  { id: "tokens", label: "Tokens" },
  { id: "cost", label: "Cost" },
] as const;
const RepairLabels = [
  { id: "validated", label: "Validated", color: "#58d7ad" },
  { id: "rejected", label: "Rejected", color: "#f2bd69" },
  { id: "proposal_failed", label: "Proposal failed", color: "#f3819b" },
  { id: "unknown", label: "Unknown outcome", color: "#9a87ff" },
] as const;
const publishLabels = [
  { id: "pushed", label: "Pushed", color: "#58d7ad" },
  { id: "no_changes", label: "No changes", color: "#67cddb" },
  { id: "blocked", label: "Blocked", color: "#f2bd69" },
  { id: "head_changed", label: "Head changed", color: "#9a87ff" },
  { id: "push_failed", label: "Push failed", color: "#f3819b" },
] as const;

function utilization(runs: Run[], getValue: (run: Run) => number | undefined, getLimit: (run: Run) => number | undefined) {
  let consumed = 0;
  let allocated = 0;
  let known = 0;
  for (const run of runs) {
    const value = getValue(run);
    const limit = getLimit(run);
    if (value === undefined || !limit) continue;
    consumed += value;
    allocated += limit;
    known++;
  }
  return { value: allocated ? consumed / allocated : undefined, detail: coverage({ known, total: runs.length, sum: undefined, avg: undefined }) };
}

export default function DashboardPage() {
  const { dataset } = useStudio();
  const [repoId, setRepoId] = useState("~all");
  const [range, setRange] = useState("all");
  const [metric, setMetric] = useState<(typeof trendOptions)[number]["id"]>("runs");
  const repositories = dataset.repositories;
  const activeRepo = repositories.some((repo) => repo.id === repoId) ? repoId : "~all";
  const latest = [...dataset.runs].sort(byRecentRun).find((run) => run.startedAt)?.startedAt;
  const endDay = latest ? new Date(latest).toISOString().slice(0, 10) : undefined;
  const startTime = range === "all" || !endDay ? undefined : Date.parse(endDay) - (Number(range) - 1) * 86_400_000;
  const runs = dataset.runs.filter((run) => (activeRepo === "~all" || run.repoId === activeRepo) && (
    range === "all" || (startTime !== undefined && run.startedAt !== undefined && Date.parse(run.startedAt) >= startTime)
  ));
  const days = observedDays(runs);
  const totals = summarize(runs);
  const statusesWithCount = statuses.map((item) => ({ ...item, count: runs.filter((run) => run.status === item.id).length }));
  const agents = agentMetrics(runs);
  const costByRepo = repositories.filter((repo) => runs.some((run) => run.repoId === repo.id)).map((repo) => {
    const cost = measure(runs.filter((run) => run.repoId === repo.id), runCost);
    return { label: repo.alias, value: cost.sum, detail: coverage(cost) };
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const repairs = runs.flatMap((run) => run.repairs);
  const knownRepairs = repairs.filter((repair) => repair.outcome !== "unknown").length;
  const severity = [
    { id: "critical", label: "Critical", color: "#f3819b" },
    { id: "high", label: "High", color: "#f2a96a" },
    { id: "medium", label: "Medium", color: "#d6bc75" },
    { id: "low", label: "Low", color: "#68cddc" },
  ] as const;
  const findings = runs.flatMap((run) => run.findings ?? []);
  const measuredDuration = runs.filter((run) => run.durationMs !== undefined);
  const durationBuckets = [
    { label: "<30s", min: 0, max: 30_000 },
    { label: "30–59s", min: 30_000, max: 60_000 },
    { label: "1–<2m", min: 60_000, max: 120_000 },
    { label: "2–<5m", min: 120_000, max: 300_000 },
    { label: "5m+", min: 300_000, max: Infinity },
  ].map((bucket) => ({
    label: bucket.label,
    value: measuredDuration.filter((run) => (run.durationMs ?? -1) >= bucket.min && (run.durationMs ?? Infinity) < bucket.max).length,
  }));
  const directions = ([
    ["Input tokens", "input"], ["Output tokens", "output"], ["Cached input tokens", "cachedInput"], ["Reasoning tokens", "reasoning"],
  ] as const).map(([label, direction]) => ({ label, value: measure(runs, (run) => runDirection(run, direction)) }));
  const totalBudgets = [
    { label: "Token ceiling", ...utilization(runs, runTokens, (run) => run.budget?.tokens) },
    { label: "Call ceiling", ...utilization(runs, runCallCount, (run) => run.budget?.calls) },
    { label: "Wall-clock ceiling", ...utilization(runs, (run) => run.durationMs, (run) => run.budget?.durationMs) },
    { label: "Repair attempt ceiling", ...utilization(runs, (run) => {
      if (run.events.some((event) => event.action === "run_start")) return run.events.filter((event) => event.action === "propose").length;
      return run.repairs.length || undefined;
    }, (run) => run.budget?.attempts) },
  ];

  return (
    <div className="analytics-page">
      <AnalyticsHeader section="Studio / Observability" title="Observability" description="Review activity, execution quality, and resource usage across repositories.">
        <Filter label="Repository" value={activeRepo} onChange={setRepoId}>
          <option value="~all">All repositories</option>
          {repositories.map((repo) => <option value={repo.id} key={repo.id}>{repo.alias}</option>)}
        </Filter>
        <Filter label="Time range" value={range} onChange={setRange} date>
          <option value="all">All recorded time</option>
          <option value="7">Last 7 days of data</option>
          <option value="30">Last 30 days of data</option>
          <option value="90">Last 90 days of data</option>
        </Filter>
      </AnalyticsHeader>
      {range !== "all" && endDay && <div className="analytics-filter-note">Through {dateLabel(endDay)} UTC, the latest recorded day in this source. Undated runs are excluded.</div>}
      {runs.length === 0 ? (
        <EmptyAnalytics title="No runs for this selection" icon={Activity}>
          <p>Adjust the filters or select a source with review telemetry.</p>
          <Link className="button button-secondary" href="/docs">Ingestion guide</Link>
        </EmptyAnalytics>
      ) : (
        <>
          <div className="analytics-kpis">
            <MetricCard name="Review runs" value={number(runs.length)} detail={`${number(statusesWithCount[0].count)} completed · ${repositories.filter((repo) => runs.some((run) => run.repoId === repo.id)).length} repositories`} icon={GitPullRequest} />
            <MetricCard name="Findings reported" value={number(totals.findings.sum)} detail={coverage(totals.findings)} icon={Crosshair} tone="amber" />
            <MetricCard name="Validated repairs" value={number(totals.validatedRepairs)} detail={`${ratio(knownRepairs ? totals.validatedRepairs / knownRepairs : undefined)} of ${number(knownRepairs)} known-outcome attempts`} icon={Wrench} tone="green" />
            <MetricCard name="Estimated API cost" value={money(totals.cost.sum)} detail={coverage(totals.cost)} icon={CircleDollarSign} tone="cyan" />
          </div>
          <div className="analytics-two analytics-trend-row">
            <Panel title="Review activity" detail="By UTC day in the selected records" action={(
              <div className="analytics-segments" aria-label="Trend metric">
                {trendOptions.map(({ id, label }) => <button type="button" key={id} aria-pressed={metric === id} onClick={() => setMetric(id)}>{label}</button>)}
              </div>
            )}>
              <TrendChart days={days} metric={metric} />
              {runs.some((run) => !run.startedAt) && <MissingData>{number(runs.filter((run) => !run.startedAt).length)} undated runs excluded from this chart.</MissingData>}
            </Panel>
            <Panel title="Run outcomes" detail={`${number(runs.length)} recorded runs`}>
              <div className="analytics-outcome-track" aria-hidden="true">
                {statusesWithCount.filter(({ count }) => count > 0).map(({ id, count, color }) => <span key={id} style={{ background: color, flex: count }} />)}
              </div>
              <div className="analytics-outcomes">
                {statusesWithCount.map(({ id, label, count, color }) => (
                  <div key={id}><span><i style={{ background: color }} />{label}</span><strong>{number(count)}</strong><small>{ratio(count / runs.length)}</small></div>
                ))}
              </div>
            </Panel>
          </div>
          <div className="analytics-kpis">
            <MetricCard name="Total tokens" value={number(totals.tokens.sum)} detail={coverage(totals.tokens)} icon={Layers3} />
            <MetricCard name="Average cost per run" value={money(totals.cost.avg)} detail={`Across ${number(totals.cost.known)} priced runs`} icon={CircleDollarSign} tone="cyan" />
            <MetricCard name="Average duration" value={duration(totals.duration.avg)} detail={coverage(totals.duration)} icon={Clock3} tone="green" />
            <MetricCard name="Model calls" value={number(totals.calls.sum)} detail={`Reported counts or recorded calls · ${coverage(totals.calls)}`} icon={Cpu} tone="amber" />
          </div>
          <div className="analytics-two">
            <Panel title="Cost by repository" detail="Estimated USD subtotal for priced runs in each repository">
              <Distribution items={costByRepo} format={money} />
            </Panel>
            <Panel title="Cost by agent" detail="Estimated USD subtotal for priced call records">
              <Distribution items={agents.map((agent) => ({ label: agent.label, value: agent.cost.sum, detail: coverage(agent.cost, "calls") }))} format={money} color="#60cedd" />
            </Panel>
            <Panel title="Findings by severity" detail={`Consolidated findings, including suggestions · ${coverage(totals.findings)}`}>
              <Distribution items={severity.map(({ id, label, color }) => ({
                label, color, value: totals.findings.known ? findings.filter((finding) => finding.severity === id).length : undefined,
              }))} />
              <div className="analytics-divider" />
              <Distribution items={([
                ["correctness", "Correctness"], ["security", "Security"], ["mixed", "Mixed"], ["other", "Other"], [undefined, "Unclassified"],
              ] as const).map(([id, label]) => ({ label, value: totals.findings.known ? findings.filter((f) => f.category === id).length : undefined }))} color="#67cddb" />
            </Panel>
            <Panel title="Repair and publication" detail="Recorded decisions and delivery outcomes">
              {repairs.length > 0
                ? <Distribution items={RepairLabels.map(({ id, label, color }) => ({ label, color, value: repairs.filter((repair) => repair.outcome === id).length }))} />
                : <MissingData>No repair attempts recorded.</MissingData>}
              <div className="analytics-divider" />
              <Distribution items={[
                ...publishLabels.map(({ id, label, color }) => ({ label, color, value: runs.filter((run) => run.publication?.outcome === id).length })),
                { label: "No publication record", value: runs.filter((run) => !run.publication).length, color: "#848097" },
              ]} />
            </Panel>
            <Panel title="Execution duration" detail={coverage(totals.duration)}>
              <DurationChart items={durationBuckets} />
            </Panel>
            <Panel title="Token accounting" detail="Cached input and reasoning are subsets of input and output, respectively.">
              <dl className="analytics-measure-list">
                {directions.map(({ label, value }) => <div key={label}><dt>{label}<small>{coverage(value)}</small></dt><dd>{number(value.sum)}</dd></div>)}
              </dl>
            </Panel>
            <Panel title="Run budget utilization" detail="Measured consumption divided by matching run ceilings">
              <Distribution items={totalBudgets} format={ratio} color="#58d7ad" maxValue={1} />
            </Panel>
            <Panel title="Agent resource utilization" detail="Share of total run token ceilings across measured runs where each agent has call records.">
              <Distribution items={agents.map((agent) => ({
                label: agent.label, value: agent.utilization,
                detail: `${number(agent.tokens.sum)} tokens in measured calls · ${agent.budgetRuns} of ${agent.budgetTotal} runs have paired usage and ceilings`,
              }))} format={ratio} color="#f2bd69" maxValue={1} />
            </Panel>
          </div>
          <Panel title="Recent executions" detail={`Latest ${Math.min(runs.length, 6)} runs in this selection`} action={<Link className="button button-secondary" href="/runs">All runs</Link>}>
            <RunTable runs={[...runs].sort(byRecentRun).slice(0, 6)} repositories={repositories} />
          </Panel>
          <div className="analytics-footnote"><FlaskConical size={14} aria-hidden="true" /> A dash indicates unavailable measurements. Estimated cost is calculated from recorded usage and configured prices.</div>
        </>
      )}
    </div>
  );
}
