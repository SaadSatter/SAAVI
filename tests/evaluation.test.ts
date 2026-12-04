import { describe, expect, it } from "vitest";
import { measureCondition, passPower } from "../src/lib/evaluation";
import type { Benchmark, Trial } from "../src/lib/schema";

const trial = (caseId: string, index: number, fields: Partial<Trial> = {}): Trial => ({
  caseId, index, condition: "generalist", outcome: "complete", hiddenPassed: 4, hiddenTotal: 4, ...fields,
});

const benchmark: Benchmark = {
  id: "fixture", source: "demo", version: "1", datasetVersion: "1", trialsPerCase: 5, calibration: [],
  cases: [
    {id: "a", alias: "Case A", split: "held-out"},
    {id: "b", alias: "Case B", split: "held-out"},
    {id: "c", alias: "Case C", split: "development"},
  ],
  trials: [
    trial("a", 1), trial("a", 2), trial("a", 3),
    trial("a", 4, { hiddenPassed: 2 }),
    trial("a", 5, { outcome: "failed", hiddenPassed: undefined, hiddenTotal: undefined }),
    trial("b", 1), trial("b", 2, { outcome: "incomplete", hiddenPassed: undefined, hiddenTotal: undefined }),
    trial("c", 1),
  ],
};

describe("evaluation reliability", () => {
  it("measures all-trial reliability using combinations", () => {
    expect(passPower(4, 5, 3)).toBeCloseTo(0.4);
    expect(passPower(2, 5, 3)).toBe(0);
    expect(passPower(2, 2, 3)).toBeUndefined();
    expect(passPower(5, 5, 5)).toBe(1);
  });

  it("counts failed and incomplete trials and reports eligible cases per k", () => {
    const result = measureCondition(benchmark, "generalist", "held-out");
    expect(result.planned).toBe(10);
    expect(result.recorded).toBe(7);
    expect(result.failed).toBe(1);
    expect(result.incomplete).toBe(1);
    expect(result.reliability[0]).toEqual({ value: 0.55, measured: 2, total: 2 });
    expect(result.reliability[1].value).toBeCloseTo(0.1);
    expect(result.reliability[1].measured).toBe(1);
    expect(result.reliability[2]).toEqual({ value: 0, measured: 1, total: 2 });
    expect(result.functionalCorrectness.value).toBeCloseTo((0.875 + 1) / 2);
    expect(result.hiddenFraction.value).toBeCloseTo(4.5 / 5);
    expect(result.completion.value).toBeCloseTo(5 / 7);
  });

  it("leaves case reliability unavailable when a completion has no hidden-test counts", () => {
    const unscored = trial("b", 3, { hiddenPassed: undefined, hiddenTotal: undefined });
    const result = measureCondition({ ...benchmark, trials: [...benchmark.trials, unscored] }, "generalist", "held-out");
    expect(result.caseResults[1].reliability).toEqual([undefined, undefined, undefined]);
    expect(result.reliability[0]).toEqual({ value: 0.6, measured: 1, total: 2 });
    expect(result.complete).toBe(6);
    expect(result.recorded).toBe(8);
  });

  it("separates development from held-out results and leaves missing metrics unknown", () => {
    const development = measureCondition(benchmark, "generalist", "development");
    const specialists = measureCondition(benchmark, "dual", "held-out");
    expect(development.recorded).toBe(1);
    expect(development.tokens.value).toBeUndefined();
    expect(specialists.recorded).toBe(0);
    expect(specialists.reliability[0].value).toBeUndefined();
  });
});
