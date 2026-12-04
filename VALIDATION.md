# Validation

Executed locally on 2026-12-03 (Node 26, macOS). Use the local binaries if `pnpm` is not installed.

| Step | Command | Result |
| --- | --- | --- |
| Lint | `pnpm lint` (`node_modules/.bin/eslint .`) | Passed, no warnings |
| Types | `pnpm typecheck` | Passed (strict) |
| Unit tests | `pnpm test` | 13/13 passed: ingestion, duplicates, persistence, cost, pass^k, calibration, public export |
| Production build | `pnpm build` | Succeeded, 12 routes |
| Browser tests | `pnpm test:browser` | 6 passed, 1 skipped (screenshot capture, opt-in) |
| Screenshots | `STUDIO_SCREENSHOTS=$PWD/screenshots pnpm test:browser -g captures` | `screenshots/*.png` |

## Browser coverage

- Landing hero, lifecycle tabs with keyboard control, and no hydration errors under reduced motion.
- Architecture inspector selection, illustrative walkthrough, and reset.
- Dashboard repository and time-range filters change run counts to match the fixtures.
- Repository history, then run-1042: rejected attempt 1 (test failure and rollback), validated attempt 2, event-type filtering, and expandable events.
- Evaluation development and held-out split, trial matrix details, and source isolation.
- Browser import: credential-like and unknown fields rejected, idempotent reimport, persistence across reload, and an empty-timeline state.
- A conflicting browser store shows a visible recovery alert and can be cleared.
- At 390 px, key pages have no horizontal overflow, mobile navigation works, and the circuit nodes stay contained.

## Not validated

Live GitHub Actions telemetry, real benchmark results, and Vercel deployment. No paid API calls were made. Demo metrics are synthetic.
