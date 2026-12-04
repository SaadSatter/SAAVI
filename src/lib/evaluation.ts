import { callTokens, estimateCall } from "./metrics";
import type { Benchmark, Trial } from "./schema";

export const conditions = [
  { id: "generalist", label: "Generalist baseline", color: "#67cddb" },
  { id: "dual", label: "Dual specialists", color: "#9a87ff" },
] as const;

export const repetitions = [1, 3, 5] as const;

export function allHiddenPassed(trial: Trial): boolean {
  return trial.outcome === "complete" &&
    trial.hiddenPassed !== undefined &&
    trial.hiddenTotal !== undefined &&
    trial.hiddenPassed === trial.hiddenTotal;
}

export function passPower(successes: number, total: number, k: number): number | undefined {
  if (k < 1 || total < k) return undefined;
  if (successes < k) return 0;
  let estimate = 1;
  for (let i = 0; i < k; i++) estimate *= (successes - i) / (total - i);
  return estimate;
}

interface Measurement {
  value?: number;
  measured: number;
  total: number;
}

function sampleMean(samples: (number | undefined)[]): Measurement {
  const measured = samples.filter((value): value is number => value !== undefined);
  return {
    value: measured.length ? measured.reduce((sum, value) => sum + value, 0) / measured.length : undefined,
    measured: measured.length,
    total: samples.length,
  };
}

function countRate(trials: Trial[], denominator: "labeledIssues" | "detected"): Measurement {
  let hits = 0;
  let opportunities = 0;
  let measured = 0;
  for (const trial of trials) {
    const expected = trial[denominator];
    if (trial.truePositives === undefined || expected === undefined) continue;
    hits += trial.truePositives;
    opportunities += expected;
    measured++;
  }
  return { value: opportunities > 0 ? hits / opportunities : undefined, measured, total: trials.length };
}

function completeTotal<T>(items: T[] | undefined, measure: (item: T) => number | undefined) {
  if (items === undefined) return undefined;
  let total = 0;
  for (const item of items) {
    const value = measure(item);
    if (value === undefined) return undefined;
    total += value;
  }
  return total;
}

export function measureCondition(
  benchmark: Benchmark,
  condition: Trial["condition"],
  split: Benchmark["cases"][number]["split"],
) {
  const cases = benchmark.cases.filter((item) => item.split === split);
  const trialsByCase = new Map<string, Trial[]>();
  for (const trial of benchmark.trials) {
    if (trial.condition !== condition) continue;
    const group = trialsByCase.get(trial.caseId);
    if (group) group.push(trial);
    else trialsByCase.set(trial.caseId, [trial]);
  }
  const caseResults = cases.map((item) => {
    const trials = trialsByCase.get(item.id) ?? [];
    const successes = trials.filter(allHiddenPassed).length;
    const hasUnscoredCompletion = trials.some((trial) => trial.outcome === "complete" && (
      trial.hiddenPassed === undefined || trial.hiddenTotal === undefined
    ));
    return {
      ...item,
      trials,
      successes,
      reliability: repetitions.map((k) => hasUnscoredCompletion ? undefined : passPower(successes, trials.length, k)),
      hidden: sampleMean(trials.map(({ hiddenPassed, hiddenTotal }) => (
        hiddenPassed !== undefined && hiddenTotal !== undefined ? hiddenPassed / hiddenTotal : undefined
      ))),
    };
  });
  const trials = caseResults.flatMap((item) => item.trials);
  return {
    caseResults,
    planned: cases.length * benchmark.trialsPerCase,
    recorded: trials.length,
    complete: trials.filter((trial) => trial.outcome === "complete").length,
    failed: trials.filter((trial) => trial.outcome === "failed").length,
    incomplete: trials.filter((trial) => trial.outcome === "incomplete").length,
    reliability: repetitions.map((_, i) => sampleMean(caseResults.map((item) => item.reliability[i]))),
    functionalCorrectness: sampleMean(caseResults.map((item) => item.hidden.value)),
    hiddenFraction: sampleMean(trials.map(({ hiddenPassed, hiddenTotal }) => (
      hiddenPassed !== undefined && hiddenTotal !== undefined ? hiddenPassed / hiddenTotal : undefined
    ))),
    detection: countRate(trials, "labeledIssues"),
    precision: countRate(trials, "detected"),
    fixQuality: sampleMean(trials.map((trial) => trial.fixQuality)),
    completion: sampleMean(trials.map((trial) => Number(trial.outcome === "complete"))),
    regression: sampleMean(trials.map((trial) => trial.regression === undefined ? undefined : Number(trial.regression))),
    tokens: sampleMean(trials.map((trial) => trial.totalTokens ?? completeTotal(trial.calls, callTokens))),
    cost: sampleMean(trials.map((trial) => completeTotal(trial.calls, (call) => estimateCall(call, benchmark.source)))),
    runtime: sampleMean(trials.map((trial) => trial.durationMs)),
  };
}
