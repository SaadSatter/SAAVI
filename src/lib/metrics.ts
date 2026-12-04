import type { ModelCall, Run, Source } from "./schema";

export const PRICING_VERSION = "studio.pricing.v1";
export const demoModel = {provider:"studio-demo", model:"illustrative-review-v1", effort:"medium"} as const;
type Rate = { input: number; cached: number; output: number };
const demoRates: Rate = {input: 2.5, cached: 0.5, output: 10};
// Exact provider/model rates for imported records require a versioned, verified entry.
const publicRates: Readonly<Record<string, Rate>> = Object.freeze({});

export function callTokens(call: ModelCall) {
  const usage = call.usage;
  if (!usage) return undefined;
  if (usage.total !== undefined) return usage.total;
  return usage.input !== undefined && usage.output !== undefined
    ? usage.input + usage.output : undefined;
}

export function estimateCall(call: ModelCall, source: Source): number | undefined {
  const illustrative = call.provider === demoModel.provider && call.model === demoModel.model;
  const rate = source === "demo" && illustrative ? demoRates : publicRates[`${call.provider}/${call.model}`];
  const usage = call.usage;
  if (!rate || usage?.input === undefined || usage.output === undefined) return undefined;
  if (usage.input > 0 && usage.cachedInput === undefined && rate.cached !== rate.input) return undefined;
  const cached = usage.cachedInput ?? 0;
  return ((usage.input - cached) * rate.input + cached * rate.cached + usage.output * rate.output) / 1_000_000;
}

export function runCost(run: Run): number | undefined {
  if (run.callCount === 0 && run.calls.length === 0) return 0;
  if (run.callCount !== run.calls.length) return undefined;
  const costs = run.calls.map(call => estimateCall(call, run.source));
  return costs.every(cost => cost !== undefined) ? costs.reduce((total, cost) => total + cost, 0) : undefined;
}

export function runTokens(run: Run): number | undefined {
  if (run.totalTokens !== undefined && run.tokenBasis !== "ledger") return run.totalTokens;
  if (run.callCount !== run.calls.length) return undefined;
  const tokens = run.calls.map(callTokens);
  return tokens.every(total => total !== undefined) ? tokens.reduce((sum, total) => sum + total, 0) : undefined;
}

export function validatedRepairs(run: Run) {
  return run.repairs.filter(attempt => attempt.outcome === "validated").length;
}
