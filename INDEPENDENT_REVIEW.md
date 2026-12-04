# Independent review

Milestone review performed by a separate QA workstream on December 3, 2026. Scope included native report ingestion, public-safe projection, local persistence, cost and benchmark calculations, desktop and mobile rendering, reduced-motion behavior, and the architecture walkthrough.

## Checks performed

| Check | Result |
| --- | --- |
| Native controller report plus audit | Imported a local offline Core fixture, preserving 19 audit events, four model calls, run status, and normalized reviewer roles. |
| Public-safe projection | The projected fixture excluded raw patch content, artifact paths, prose finding details, review evidence, and private URLs. Commit hashes are withheld by default. Normalized browser imports validate against strict object schemas. This check used a local fixture and does not establish the disclosure approval of future input. |
| Local import idempotency and persistence | The first import added one run. Reimporting the same input produced one duplicate. A fresh storage instance read exactly one retained run. |
| Cost | Independently calculated $0.0071 for 1,000 input tokens (200 cached) and 500 output tokens (300 reasoning) at the fixture rates. Studio matched that amount, omitted missing-cache estimates, and did not apply demo pricing to production records. |
| Repeated trials | The implementation returned 0.4 for four successes out of five at k=3 and correctly averaged benchmark case results. Recorded failures and incomplete trials stayed in the reliability denominator. Calibration rows showed labeled sample denominators. |
| Responsive rendering | Headless Chrome loaded the landing, architecture, observability, run, evaluation, and documentation pages at 1,440 px and 390 px without document-level horizontal scroll or uncaught page exceptions. Screenshots exposed a clipped mobile circuit node despite the lack of page-level overflow. |
| Architecture | After the canvas hydrated, the 13 nodes rendered and the walkthrough advanced from its start state. The diagram must finish measuring nodes before screenshot capture. |
| Source status | Reviewed the independent source views, visible demonstration label, and empty benchmark state. This checkout contains adapter and evaluation runner stubs. The demo does not establish live or benchmark performance. |

## Findings delivered to integration

| Severity | Finding | Requested resolution |
| --- | --- | --- |
| High | A native envelope claiming a complete run could be imported with no baseline tests. Core's completed-state contract requires a passing, nonempty baseline and, for a changed run, a passing final test and successful publication. | Reject inconsistent Core completion claims at import. Retain the source's reported measurements and explain the validation failure. |
| High | A valid JSON export using a built-in demonstration ID could be persisted by the CLI and subsequently collide with the bundled fixtures in the Studio provider. | Check conflicts with bundled IDs before persistence and recover visibly from existing conflicts. |
| Medium | Reduced-motion initial paint rendered different server and client Motion attributes on the landing circuit and workflow panel. | Use matching first-render styles and apply transition behavior on interaction. |
| Medium | The mobile hero circuit board expanded beyond its card, clipping the right branch at 390 px. | Size the board explicitly to its card and verify node containment. |
| Low | Native run IDs derived from the projection changed when PR disclosure options changed. | Use identity independent of presentation permissions or a stable approved identifier for redisclosure. |
| Low | The first activity line was flat in the original synthetic data. Some default filter text truncated on narrow screens. | Improve the fixture distribution and allow controls to use more width. |

## Remaining boundaries

This was a local review of imported fixtures and UI. Live GitHub writes, production model responses, real benchmark outputs, SaaS hosting, and WCAG conformance were outside the evidence available. A first independent invocation of the shared Playwright test file collided with another invocation's trace directory. The successful custom Chrome layout sweep used separate temporary captures.

## Resolution status (integration pass)

| Finding | Status |
| --- | --- |
| Inconsistent Core completion claims | Resolved. `adaptCoreReport` rejects a `complete` status without a passing nonempty baseline, final check, resolved findings, and pushed publication for changed runs. |
| Demo-ID collision | Resolved. The CLI merges against bundled demo data before persisting and rejects conflicts. The browser provider shows a visible alert with a "Clear browser imports" recovery action when stored data conflicts (browser test added). |
| Reduced-motion hydration mismatch | Resolved. The landing browser test asserts no hydration errors. |
| Mobile circuit clipping | Resolved. The mobile browser test asserts every circuit node stays inside the board at 390 px. |
| Unstable native run IDs | Resolved. The run fingerprint excludes source, PR, and SHA disclosure fields. |
| Flat activity line | Resolved. Synthetic run dates are clustered. |
