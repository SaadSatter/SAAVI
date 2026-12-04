# Architecture

## SAAVI Core behavior

Studio was built against the locally checked-out Core main revision `7df75cd` dated November 30, 2026. The design reflects the offline implementation and the adapter interfaces. Core code and artifacts stay outside the Studio repository.

| Boundary | Behavior at the inspected revision |
|---|---|
| Snapshot | The controller consumes a repository port. The production PR snapshot factory remains a stub. |
| Baseline tests | The controller requires a passing result with collected tests before retaining repairs. Specialist review may continue after a baseline failure, with repair and publication blocked. |
| Review | Correctness and security run in sequence with independent context and separate shares of one aggregate budget. The generalist is an alternate evaluation condition. |
| Consolidation and calibration | Complete-linkage consolidation merges grounded duplicate claims. The optional model evidence check defaults off. Frozen calibration and supported evidence determine eligibility. |
| Repair | At most two proposals. Patch application and discard use the repository port. The controller can retry with bounded feedback from a rejected proposal or check. |
| Validation | After-change tests and originating reviewer verification gate retention. Rejected edits are discarded. A final check is required when the retained state differs from the last tested state. |
| Publication | The controller guards writes and delegates publication through a port. The live publisher and sandbox are stubs. |
| Audit | Reports contain summary, status and provenance sections. The embedded events and companion JSONL carry timestamped decisions and per-call accounting. |
| Evaluation | Fresh clients and budgets are implemented offline. The dataset manifest, runner, and calibration producer are stubs. The evaluation-method decisions and pending interfaces are described in the Core handoff. |

## Studio layers

1. **Adapter** projects native report v1 and JSONL inputs into allowlisted Studio telemetry. A stricter path validates already-sanitized Studio exports.
2. **Store** exposes asynchronous read and import operations. The local filesystem implementation uses validation, an exclusive import lock and a single atomic rename. The browser stores a separate dataset on its origin.
3. **Read model** merges local data with the fixture dataset and scopes every workspace surface to the selected source. Analytics operate on normalized records and derive measurements consistently across surfaces.
4. **Presentation** uses Next.js App Router with client-side interaction, React Flow for architecture, Recharts for analytics, and Motion for the landing diagram. Run events are plotted from audit timestamps. A walkthrough or demo diff is labeled illustrative.

## Decisions

- A separate Git root isolates Studio from the existing workspaces. The repository has a local name and no configured remote.
- The first milestone uses local JSON and browser storage. A future PostgreSQL store can implement the same repository interface and serve the same versioned read model.
- The data schema treats a PR reference as optional repository-linked information on a run. Agent execution views group call and audit records. Normalized calls, tests, repairs and findings scope their identifiers to a run.
- Native exports retain safe structured measurements and suppress unstructured evidence. The run detail includes a synthetic pagination diff for the first demonstration run.
- The workspace defaults to fixtures. Offline, production, benchmark, and demonstration records have separate dataset selections.
- Pricing is a versioned exact-match registry. The bundled demo rate applies to the synthetic model only.
