# Data contract

`src/lib/schema.ts` defines `studio.telemetry.v1` with Zod validation. The root contains `repositories`, `runs`, and `benchmarks`. Unknown fields in Studio exports are rejected. Import errors carry schema paths and error codes without quoting raw field values. Each input is limited to 2 MiB and records and arrays also have explicit bounds.

## Records

| Record | Key and relationship |
|---|---|
| Repository | Approved `id` and display `alias`. Runs refer to the ID. |
| Review run | Unique ID, repository, source, status, optional PR number and head SHA, effective model and budget, optional execution and accounting fields. |
| Finding | Run-scoped ID, reviewer provenance, severity, category when known, confidence band, proposal or resolution status. |
| Model call | Run-scoped call index and role with optional model, reasoning effort, prompt version, latency and usage. |
| Repair attempt | Run-scoped ID, optional attempt number, finding refs, outcome, and structured test or rollback metadata. |
| Test and verification | Test outcome, counts, duration and exit code when known. Verification links a finding and optional patch to a supporting reviewer verdict. |
| Audit event | ISO timestamp, known action and normalized outcome, with optional role or structured references. |
| Publication | Outcome and explicitly approved commit SHA. |
| Benchmark | Version, dataset version, planned repetitions, cases with splits, trial rows, condition, and calibration aggregates. |

## Native compatibility

The CLI accepts Core version `"1"` in two forms. The controller shape wraps `run`, `metadata`, `events`, and optional verdicts. The scaffold CLI emits a bare `RunResult`; it supplies no audit timeline, duration, or model calls. A supplied JSONL companion and nonempty embedded events must agree on their validated fields. Studio never interpolates stage timestamps. An unrecognized future Core schema or action receives a validation error.

Core statuses `complete`, `partial`, and `blocked` are carried through. Studio also supports `failed` for a normalized run with explicit failure evidence. Studio never promotes a native status. Retention audit decisions determine validated repair attempts. The finding status and publication outcome remain separate measures. A Core `discard: ok` is reported as rollback evidence since Core can emit it before the adapter returns.

The adapter assigns run-local finding and patch IDs. Use a verified `--run-id` to carry a stable upstream execution ID. When Core supplies none, Studio hashes the approved report projection, including the alias identifier and available timestamps. A modified audit or measurement projection can produce a different inferred ID. Disclosure flags and source classification do not change the inferred ID, so conflicting revisions require deliberate reconciliation. Identical timestamp-free artifacts for the same repository need distinct approved execution IDs if they represent distinct events.

Repository, run and benchmark IDs are checked for conflicts. Reimporting the same normalized record is idempotent. A different payload with the same identifier is rejected as a conflict. Optional values remain absent. Native reports default to the offline source because offline controller fixtures may use Core's production envelope. Core demo mode or synthetic metadata selects the demo source. Native benchmark ingestion is pending an actual Core output format. Approved normalized benchmark datasets can be imported now.

## Counting and cost

Core v1 totals in report metadata are ledger charges, stored as `totalTokens` with `tokenBasis: "ledger"`. For complete provider usage views, Studio uses the call records. A failed v1 call with zero recorded tokens and no separate usage marker remains unknown. Cached and reasoning counts are tracked separately where provided. Reasoning tokens are a subset of output, and cached input is a subset of input. The estimator prices only covered call usage against an exact model and provider entry and applies the cached rate to the recorded subset. Run cost is available when every started call has an estimate, or the source explicitly declares zero calls. Dashboard averages disclose which runs have known measurements. See `src/lib/metrics.ts` for pricing version and the fixture-only rates.

Counts of findings describe reviewer output. Verification and retention describe the recorded evidence for a repair. Benchmark correctness claims require labeled results and hidden-test aggregates. Trial pass<sup>k</sup> uses the mean over eligible cases of C(successes,k) / C(recorded trials,k). A success requires a complete trial with all hidden tests passed. Failed and incomplete trial records count against reliability. Cases with fewer than k recorded trials are excluded and reported as uncovered. Development and held-out views remain distinct.
