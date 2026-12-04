import { callTokens, estimateCall, runCost, runTokens, validatedRepairs } from "@/lib/metrics";
import type { AgentId, ModelCall, Run } from "@/lib/schema";

export const statuses = [
  { id: "complete", label: "Completed", color: "#58d7ad" },
  { id: "partial", label: "Partial", color: "#f2bd69" },
  { id: "blocked", label: "Blocked", color: "#9a87ff" },
  { id: "failed", label: "Failed", color: "#f3819b" },
] as const;

export const agentLabel: Record<AgentId, string> = {
  generalist: "Generalist", correctness: "Correctness", security: "Security", assessor: "Assessor", repair: "Repair",
  verify: "Verification", verify_correctness: "Correctness verification",
  verify_security: "Security verification", verify_generalist: "Generalist verification",
};

export const number = (value?: number) => value === undefined ? "—" : value.toLocaleString("en-US", { maximumFractionDigits: 0 });
export const ratio = (value?: number) => value === undefined ? "—" : `${(value * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
export const dateLabel = (value?: string) => value
  ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value))
  : "Undated";

export function money(value?: number) {
  if (value === undefined) return "—";
  if (value === 0) return "$0.00";
  if (value < 0.0001) return "<$0.0001";
  return value.toLocaleString("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: value < 1 ? 4 : 2,
  });
}

export function duration(ms?: number) {
  if (ms === undefined) return "—";
  if (ms < 1000) return `${number(ms)} ms`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function measure<T>(items: T[], get: (item: T) => number | undefined) {
  let sum = 0;
  let known = 0;
  for (const item of items) {
    const value = get(item);
    if (value === undefined) continue;
    sum += value;
    known++;
  }
  return { sum: known > 0 ? sum : undefined, avg: known > 0 ? sum / known : undefined, known, total: items.length };
}

export function coverage({ known, total }: ReturnType<typeof measure>, word = "runs") {
  return `${number(known)} of ${number(total)} ${word} measured`;
}

type Direction = "input" | "output" | "cachedInput" | "reasoning";

export function runDirection(run: Run, dir: Direction): number | undefined {
  if (run.callCount === 0 && run.calls.length === 0) return 0;
  if (!run.calls.length || run.callCount !== run.calls.length) return undefined;
  const m = measure(run.calls, (call) => call.usage?.[dir]);
  return m.known === run.calls.length ? m.sum : undefined;
}

export function runCallCount(run: Run) {
  return run.callCount ?? (run.calls.length > 0 ? run.calls.length : undefined);
}

export function summarize(runs: Run[]) {
  return {
    tokens: measure(runs, runTokens), cost: measure(runs, runCost), duration: measure(runs, (r) => r.durationMs),
    findings: measure(runs, (r) => r.findings?.length), calls: measure(runs, runCallCount),
    validatedRepairs: runs.reduce((sum, r) => sum + validatedRepairs(r), 0),
  };
}

export function byRecentRun(a: Run, b: Run) {
  return (b.startedAt ? Date.parse(b.startedAt) : -Infinity) - (a.startedAt ? Date.parse(a.startedAt) : -Infinity) ||
    a.id.localeCompare(b.id);
}

export function observedDays(runs: Run[]) {
  const buckets = new Map<string, Run[]>();
  for (const run of runs) {
    if (!run.startedAt) continue;
    const day = new Date(run.startedAt).toISOString().slice(0, 10);
    const bucket = buckets.get(day);
    if (bucket) bucket.push(run);
    else buckets.set(day, [run]);
  }
  const times = Array.from(buckets.keys(), (day) => Date.parse(day)).sort((a, b) => a - b);
  const dayMs = 86_400_000;
  const first = times[0];
  const last = times.at(-1);
  const span = last !== undefined && first !== undefined ? (last - first) / dayMs + 1 : 0;
  const displayed = span <= 366 ? Array.from({ length: span }, (_, index) => first + index * dayMs) : times;
  return displayed.map((time) => {
    const day = new Date(time).toISOString().slice(0, 10);
    const list = buckets.get(day) ?? [];
    const tokens = measure(list, runTokens);
    const cost = measure(list, runCost);
    return {
      day, time, runs: list.length,
      tokens: tokens.sum, tokenCoverage: coverage(tokens),
      cost: cost.sum, costCoverage: coverage(cost),
    };
  });
}

export function agentMetrics(runs: Run[]) {
  const callsByAgent = new Map<string, { run: Run; call: ModelCall }[]>();
  for (const run of runs) {
    for (const call of run.calls) {
      const id = call.agent ?? "unattributed";
      const items = callsByAgent.get(id);
      if (items) items.push({ run, call });
      else callsByAgent.set(id, [{ run, call }]);
    }
  }

  return Array.from(callsByAgent, ([id, calls]) => {
    const runGroups = new Map<Run, ModelCall[]>();
    for (const { run, call } of calls) {
      const existing = runGroups.get(run);
      if (existing) existing.push(call);
      else runGroups.set(run, [call]);
    }
    let budgetTokens = 0;
    let usedTokens = 0;
    let budgetRuns = 0;
    for (const [run, assignedCalls] of runGroups) {
      const tokens = measure(assignedCalls, callTokens);
      if (!run.budget?.tokens || tokens.known !== assignedCalls.length ||
          run.callCount !== run.calls.length) continue;
      budgetRuns++;
      budgetTokens += run.budget.tokens;
      usedTokens += tokens.sum ?? 0;
    }
    return {
      id, label: id === "unattributed" ? "Unattributed" : agentLabel[id as AgentId],
      cost: measure(calls, ({ run, call }) => estimateCall(call, run.source)),
      tokens: measure(calls, ({ call }) => callTokens(call)), calls: calls.length,
      utilization: budgetTokens ? usedTokens / budgetTokens : undefined, budgetRuns, budgetTotal: runGroups.size,
    };
  }).sort((a, b) => b.calls - a.calls);
}
