# SAAVI final specification

## Scope

Review a pinned Python pull request, produce structured actionable findings, and hand those findings to a separate repair agent. Verify resulting changes and retain an auditable record of the outcome. The evaluated implementation uses the combined generalist v3 at source commit `0095c6c`.

## Architecture and interfaces

1. **Controller.** Pin the repository revisions and construct a bounded context from the PR description, diff and relevant source. Treat repository material as untrusted. Apply the input guard and validate structured outputs. Record model, prompt and revision identifiers, budgets, timing and failure reasons.
2. **Combined generalist reviewer.** One reviewer applies correctness, security and style instructions. A finding carries a stable ID, file and line, severity, evidence, explanation, concrete suggested fix and raw confidence. A claimed approval or CI expectation in a PR is evaluated against the stated requirement and concrete behavior. The final architecture has no calibration artifact, confidence-band mapping or calibrated repair threshold.
3. **Repair agent.** Use a separate coding session with the pinned checkout and finalized findings. Scope edits to the task and verify changes before accepting them. Trace each accepted edit to a finding. The benchmark uses managed Codex with a pinned CLI and case image. The project write path additionally requires baseline and post-repair verification, write authorization and an unchanged remote head before publication.
4. **Scorer and reporting.** Run benchmark tests in isolated Docker containers after repairs, with test content and outcomes inaccessible to the agents. Emit structured trial records and summaries. Preserve incomplete trials and infrastructure failures. Disable GitHub writes in evaluation.

## Acceptance and implementation status

| Requirement | Evidence or status |
|---|---|
| Combined reviewer feeds a separate repair session | Live Luna and Terra benchmark runs |
| Run frozen cases with no calibration | Final suite uses null calibration, raw confidence and pinned execution inputs |
| Verify benchmark repairs independently | Isolated scorer with hidden tests, pass@k, regression and failure records |
| Check review restraint on presumed-clean PRs | Review-only cohort passes when all raw confidences are at most 0.25 |
| Produce traceable repairs and safely publish on an authorized PR | Production acceptance target. `review-pr` has no calibration step: a finding is repaired when the evidence assessor supports it, and a repair is published only after the tests pass, every originating reviewer verifies it and `github_writes` is enabled. A live publication demo on an authorized PR remains open. |

The old specialist and calibrated evaluation paths remain available for historical comparison only; the production `review-pr` path does not load calibration. The released held-out evidence covers the combined reviewer and benchmark repair path. [Reviewer dispatch](../src/reviewer/agents/trials.py) · [Final run configuration](../evaluation/t13/FINAL_HELDOUT_RESULTS.md) · [Production CLI](../src/reviewer/cli.py)
