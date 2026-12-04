"use client";

import { useState } from "react";
import Link from "next/link";
import { Beaker, Check, Circle, FileQuestion, GitCompareArrows, Hourglass, Minus, X } from "lucide-react";
import type { Benchmark, Trial } from "@/lib/schema";
import { allHiddenPassed, conditions, measureCondition, repetitions } from "@/lib/evaluation";
import { useStudio } from "@/lib/studio";
import { AnalyticsHeader, EmptyAnalytics, Filter, MissingData, Panel } from "@/components/analytics-ui";
import { dateLabel, duration, money, number, ratio } from "@/components/analytics-data";

type Split = Benchmark["cases"][number]["split"];
type Result = ReturnType<typeof measureCondition>;
type Selected = { caseId: string; condition: Trial["condition"]; index: number; };
type Results = typeof conditions[number] & { data: Result };
const casesPerPage = 20;

function RatioChart({ results }: { results: Results[] }) {
  return (
    <div className="analytics-comparison">
      <div className="analytics-legend">
        {results.map(({ id, label, color }) => <span key={id}><i style={{ background: color }} />{label}</span>)}
      </div>
      <div className="analytics-comparison-axis" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
      {repetitions.map((k, index) => (
        <div className="analytics-comparison-row" key={k}>
          <h3>pass<sup>{k}</sup></h3>
          <div>
            {results.map(({ id, label, color, data }) => {
              const stat = data.reliability[index];
              return (
                <div className="analytics-comparison-pair" key={id} role="group" aria-label={label}>
                  <div className="analytics-bar-track" aria-hidden="true"><span style={{ width: `${(stat.value ?? 0) * 100}%`, background: color }} /></div>
                  <strong>{ratio(stat.value)}</strong>
                  <small>{stat.measured}/{stat.total} cases</small>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function trialMarker(trial?: Trial) {
  if (!trial) return { id: "missing", label: "No record", icon: Minus };
  if (trial.outcome === "failed") return { id: "failed", label: "Execution failed", icon: X };
  if (trial.outcome === "incomplete") return { id: "partial", label: "Incomplete trial", icon: Hourglass };
  if (allHiddenPassed(trial)) return { id: "pass", label: "All hidden tests passed", icon: Check };
  if (trial.hiddenPassed !== undefined && trial.hiddenTotal !== undefined) return { id: "failed", label: "Hidden-tests failure", icon: X };
  return { id: "unknown", label: "Hidden-test result unavailable", icon: FileQuestion };
}

function CaseNavigation({ count, page, setPage }: { count: number, page: number, setPage: (page: number) => void }) {
  if (count <= casesPerPage) return null;
  return (
    <div className="analytics-case-navigation">
      <span aria-live="polite">Cases {page * casesPerPage + 1}–{Math.min(count, (page + 1) * casesPerPage)} of {count}</span>
      <button type="button" className="button button-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
      <button type="button" className="button button-secondary" disabled={(page + 1) * casesPerPage >= count} onClick={() => setPage(page + 1)}>Next</button>
    </div>
  );
}

function TrialMatrix({ results, benchmark }: { results: Results[]; benchmark: Benchmark }) {
  const [selected, setSelected] = useState<Selected | undefined>();
  const [page, setPage] = useState(0);
  const cases = results[0].data.caseResults;
  if (cases.length === 0) return <MissingData>No cases recorded for this split.</MissingData>;
  const start = page * casesPerPage;
  const openCase = selected && results.find(({ id }) => id === selected.condition)?.data.caseResults.find((item) => item.id === selected.caseId);
  const openTrial = selected && openCase?.trials.find((item) => item.index === selected.index);
  const slots = Array.from({ length: benchmark.trialsPerCase }, (_, i) => i + 1);
  return (
    <>
      <CaseNavigation count={cases.length} page={page} setPage={(next) => { setPage(next); setSelected(undefined); }} />
      <div className="analytics-table-scroll" tabIndex={0} role="region" aria-label="Trial outcome matrix">
        <table className="analytics-table analytics-matrix">
          <thead>
            <tr>
              <th scope="col">Case</th><th scope="col">Condition</th>
              {slots.map((slot) => <th scope="col" key={slot}>Trial {slot}</th>)}
              <th scope="col">Successes / recorded</th>
            </tr>
          </thead>
          {cases.slice(start, start + casesPerPage).map((item, offset) => (
            <tbody key={item.id}>
              {results.map(({ id, label, data, color }, conditionIndex) => {
                const current = data.caseResults[start + offset];
                const trialByIndex = new Map(current.trials.map((trial) => [trial.index, trial]));
                return (
                  <tr key={id}>
                    {conditionIndex === 0 && <th scope="rowgroup" rowSpan={results.length}>{item.alias}</th>}
                    <th scope="row"><span className="analytics-key"><i style={{ background: color }} />{label}</span></th>
                    {slots.map((index) => {
                      const trial = trialByIndex.get(index);
                      const { id: marker, label: status, icon: Icon } = trialMarker(trial);
                      const active = selected?.caseId === item.id && selected?.condition === id && selected?.index === index;
                      return (
                        <td key={index}>
                          {trial
                            ? <button type="button" className={`analytics-trial ${marker}`} aria-pressed={active} aria-label={`${item.alias} · ${label} · Trial ${index} · ${status}`} title={status} onClick={() => setSelected(active ? undefined : { caseId: item.id, condition: id, index })}><Icon aria-hidden="true" size={14} /></button>
                            : <span className={`analytics-trial ${marker}`} title={status} role="img" aria-label={status}><Icon size={14} aria-hidden="true" /></span>}
                        </td>
                      );
                    })}
                    <td>{number(current.successes)} / {number(current.trials.length)}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      <div className="analytics-legend analytics-matrix-key">
        <span><Check size={14} className="pass" />All tests pass</span><span><X size={14} className="failed" />Failed</span>
        <span><Hourglass size={14} className="partial" />Incomplete</span><span><FileQuestion size={14} className="unknown" />Unscored</span><span><Minus size={14} />No record</span>
      </div>
      {openCase && openTrial && (
        <section className="analytics-trial-detail" aria-label="Selected trial details">
          <h3>{openCase.alias} · Trial {openTrial.index} · {conditions.find(({ id }) => id === openTrial.condition)?.label}</h3>
          <p>{trialMarker(openTrial).label}{openTrial.failureKind && <> · {openTrial.failureKind} failure</>}</p>
          <dl>
            <div><dt>Hidden tests</dt><dd>{number(openTrial.hiddenPassed)} / {number(openTrial.hiddenTotal)}</dd></div>
            <div><dt>Tokens</dt><dd>{number(openTrial.totalTokens)}</dd></div>
            <div><dt>Runtime</dt><dd>{duration(openTrial.durationMs)}</dd></div>
          </dl>
        </section>
      )}
    </>
  );
}

function Calibration({ benchmark, split }: { benchmark: Benchmark; split: Split }) {
  const calibration = benchmark.calibration.filter((band) => band.split === split);
  if (calibration.length === 0) return <MissingData>No labeled confidence-band samples were supplied for this split.</MissingData>;
  return (
    <div className="analytics-calibration-grid">
      {conditions.map((condition) => (
        <div key={condition.id}>
          <h3 className="analytics-key"><i style={{ background: condition.color }} />{condition.label}</h3>
          {(["low", "medium", "high"] as const).map((band) => {
            const bin = calibration.find((item) => item.condition === condition.id && item.band === band);
            return (
              <div key={band} className="analytics-calibration-row">
                <div><strong>{band}</strong><span>{bin ? `${number(bin.correct)}/${number(bin.samples)} correct` : "No sample"}</span><b>{ratio(bin && bin.correct / bin.samples)}</b></div>
                <div className="analytics-calibration-track" aria-hidden="true">
                  {bin && <span style={{ width: `${bin.correct / bin.samples * 100}%`, background: condition.color }} />}
                  {bin?.meanConfidence !== undefined && <i style={{ left: `${bin.meanConfidence * 100}%` }} />}
                </div>
                {bin?.meanConfidence !== undefined && <small>Mean confidence {ratio(bin.meanConfidence)}</small>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MetricComparison({ results }: { results: Results[] }) {
  const rows = [
    { label: "Functional correctness", key: "functionalCorrectness", detail: "Mean of per-case hidden-test fractions", format: ratio, unit: "cases" },
    { label: "Fraction of hidden tests passed", key: "hiddenFraction", detail: "Mean over scored trials", format: ratio, unit: "trials" },
    { label: "Issue detection", key: "detection", detail: "True positives ÷ labeled issues", format: ratio, unit: "trials" },
    { label: "Precision", key: "precision", detail: "True positives ÷ detected findings", format: ratio, unit: "trials" },
    { label: "Fix quality", key: "fixQuality", detail: "Mean recorded normalized fix score", format: ratio, unit: "trials" },
    { label: "Completion rate", key: "completion", detail: "Completed trials ÷ recorded trials", format: ratio, unit: "trials" },
    { label: "Regression rate", key: "regression", detail: "Trials with regressions ÷ trials assessed", format: ratio, unit: "trials" },
    { label: "Tokens", key: "tokens", detail: "Mean across trials with recorded usage", format: number, unit: "trials" },
    { label: "Estimated API cost", key: "cost", detail: "Mean across fully priced trials", format: money, unit: "trials" },
    { label: "Runtime", key: "runtime", detail: "Mean across trials with a duration", format: duration, unit: "trials" },
  ] as const;
  return (
    <div className="analytics-table-scroll" tabIndex={0} role="region" aria-label="Comparison metrics table">
      <table className="analytics-table analytics-eval-metrics">
        <thead><tr><th scope="col">Metric</th>{results.map(({ id, label }) => <th key={id} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ label, key, detail, format, unit }) => (
            <tr key={key}>
              <th scope="row">{label}<small>{detail}</small></th>
              {results.map(({ id, data }) => (
                <td key={id}><strong>{format(data[key].value)}</strong><small>{data[key].measured}/{data[key].total} {unit} measured</small></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CaseResults({ results }: { results: Results[] }) {
  const [page, setPage] = useState(0);
  const cases = results[0].data.caseResults;
  if (cases.length === 0) return <MissingData>No cases recorded for this split.</MissingData>;
  const start = page * casesPerPage;
  return (
    <>
      <CaseNavigation count={cases.length} page={page} setPage={setPage} />
      <div className="analytics-table-scroll" tabIndex={0} role="region" aria-label="Per-case results">
      <table className="analytics-table">
        <thead><tr><th scope="col">Case</th><th scope="col">Condition</th><th scope="col">Hidden-test fraction</th><th scope="col">pass<sup>1</sup></th><th scope="col">pass<sup>3</sup></th><th scope="col">pass<sup>5</sup></th></tr></thead>
        {cases.slice(start, start + casesPerPage).map((item, offset) => (
          <tbody key={item.id}>
            {results.map(({ id, label, color, data }, conditionIndex) => {
              const measured = data.caseResults[start + offset];
              return (
                <tr key={id}>
                  {conditionIndex === 0 && <th scope="rowgroup" rowSpan={results.length}>{measured.alias}</th>}
                  <th scope="row"><span className="analytics-key"><i style={{ background: color }} />{label}</span></th>
                  <td>{ratio(measured.hidden.value)}<small>{measured.hidden.measured}/{measured.hidden.total} trials measured</small></td>
                  {measured.reliability.map((value, metric) => <td key={repetitions[metric]}>{ratio(value)}</td>)}
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
      </div>
    </>
  );
}

export default function EvaluationPage() {
  const { dataset, source, setSource } = useStudio();
  const [benchmarkId, setBenchmarkId] = useState<string | undefined>();
  const [split, setSplit] = useState<Split>("held-out");
  const benchmark = dataset.benchmarks.find((item) => item.id === benchmarkId) ?? dataset.benchmarks[0];
  const results = benchmark ? conditions.map((entry) => ({ ...entry, data: measureCondition(benchmark, entry.id, split) })) : [];
  return (
    <div className="analytics-page">
      <AnalyticsHeader section="Studio / Evaluation" title="Evaluation Lab" description="Compare the generalist baseline and dual specialists across repeated benchmark trials.">
        {benchmark && (
          <>
            <Filter label="Benchmark" value={benchmark.id} onChange={setBenchmarkId}>
              {dataset.benchmarks.map(({ id, version, source: lineage }) => <option value={id} key={id}>{id} · {version}{lineage === "demo" ? " (demo)" : ""}</option>)}
            </Filter>
            <Filter label="Dataset split" value={split} onChange={(value) => setSplit(value as Split)}>
              <option value="held-out">Held-out</option><option value="development">Development</option>
            </Filter>
          </>
        )}
      </AnalyticsHeader>
      {!benchmark ? (
        <EmptyAnalytics title="No evaluation results imported" icon={Beaker}>
          <p>Import a sanitized benchmark dataset or open the demonstration to explore the trial matrix and reporting methods.</p>
          {source !== "demo" && <button className="button button-secondary" type="button" onClick={() => setSource("demo")}>View demonstration</button>}
          <Link href="/docs" className="button button-secondary">Evaluation methodology</Link>
        </EmptyAnalytics>
      ) : (
        <>
          {benchmark.source === "demo" && <div className="analytics-eval-demo"><Beaker size={16} aria-hidden="true" /> Synthetic benchmark data for demonstration.</div>}
          <div className="analytics-two analytics-condition-grid">
            {results.map(({ id, label, color, data }) => (
              <article key={id} className="analytics-panel analytics-condition" style={{ borderTopColor: color }}>
                <div className="analytics-condition-head"><GitCompareArrows size={18} aria-hidden="true" style={{ color }} /><h2>{label}</h2></div>
                <dl>
                  <div><dt>Trial records</dt><dd>{data.recorded}<small> / {data.planned} planned</small></dd></div>
                  <div><dt>Completed</dt><dd>{data.complete}</dd></div>
                  <div><dt>Failed</dt><dd>{data.failed}</dd></div>
                  <div><dt>Incomplete</dt><dd>{data.incomplete}</dd></div>
                </dl>
              </article>
            ))}
          </div>
          <div className="analytics-two analytics-eval-top">
            <Panel title="Repeated-trial reliability" detail="Mean case-level probability that all k draws succeed">
              <RatioChart results={results} />
              <p className="analytics-panel-note">Each case contributes C(successes, k) / C(recorded trials, k) when it has at least k records. Failures and incomplete trials remain in the denominator. A case with an unscored completion has no reliability estimate. The matrix includes planned slots without records.</p>
            </Panel>
            <Panel title="Benchmark configuration" detail="Recorded configuration for both conditions">
              <dl className="analytics-measure-list analytics-config-list">
                <div><dt>Dataset version</dt><dd>{benchmark.datasetVersion}</dd></div>
                <div><dt>Benchmark version</dt><dd>{benchmark.version}</dd></div>
                <div><dt>Model and effort</dt><dd>{benchmark.model ?? "—"}{benchmark.effort && <> · {benchmark.effort}</>}</dd></div>
                <div><dt>Trials per case and condition</dt><dd>{number(benchmark.trialsPerCase)}</dd></div>
                <div><dt>Nominal review budget</dt><dd>{number(benchmark.aggregateReviewTokens)} tokens</dd></div>
                {benchmark.outputPerCall !== undefined && <div><dt>Output cap per call</dt><dd>{number(benchmark.outputPerCall)} tokens</dd></div>}
                <div><dt>Calibration version</dt><dd>{benchmark.calibrationVersion ?? "—"}</dd></div>
                <div><dt>Calibration frozen</dt><dd>{benchmark.calibrationFrozenAt ? dateLabel(benchmark.calibrationFrozenAt) : "—"}</dd></div>
              </dl>
              <p className="analytics-panel-note">The comparison protocol uses matching aggregate ceilings. One generalist call and two specialist calls produce different attainable output under per-call caps.</p>
            </Panel>
          </div>
          <Panel title="Repeated-trial outcome matrix" detail="Select a recorded trial for details.">
            <TrialMatrix key={`${benchmark.id}-${split}`} benchmark={benchmark} results={results} />
          </Panel>
          <Panel title="Per-case results" detail="Case reliability uses recorded trials with known outcomes. Hidden-test fractions use scored trials.">
            <CaseResults key={`${benchmark.id}-${split}`} results={results} />
          </Panel>
          <Panel title="Condition comparison" detail="Measurement coverage is shown beside each metric.">
            <MetricComparison results={results} />
          </Panel>
          <Panel title="Confidence calibration" detail="Bar length shows observed correctness. A white mark shows recorded mean confidence.">
            <Calibration benchmark={benchmark} split={split} />
          </Panel>
          <div className="analytics-footnote"><Circle size={12} aria-hidden="true" /> A trial succeeds when it completes and every hidden test passes after the evaluation coding agent applies the finalized review.</div>
        </>
      )}
    </div>
  );
}
