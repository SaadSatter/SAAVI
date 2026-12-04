# Integration

## Initial workflow

1. Run Core in an authorized environment or obtain a separately approved Core report artifact.
2. Pass `report.json` and, if available, `events.jsonl` to the Studio CLI locally.
3. Supply an approved repository ID and alias. Opt into a public PR number or commit SHA only after approval.
4. Import the sanitized JSON into Studio through its file control or CLI.

The [example GitHub Actions workflow](examples/github-actions.yml) downloads an existing report artifact from an upstream workflow run, projects it into Studio telemetry, and uploads the sanitized JSON. It is a manually dispatched example. The producer job and its credentials remain deployment-specific. Copy the example into a trusted private checkout that contains the Studio sanitizer and has permission to read the producer artifact. Substitute an approved alias and identifier before use. Native offline artifacts and normalized benchmark exports are usable without GitHub.

## Changes proposed for Core live telemetry

- Implement and validate the repository snapshot, patch lifecycle, sandbox and publishing ports. Review their deadline and containment behavior in an authorized environment.
- Emit an explicit execution ID before readiness and preserve it through terminal reporting. Add structured failure envelopes for CLI paths that currently exit before writing a report.
- Record authorized public repository IDs separately from private PR URLs. Include a timestamp for run start and terminal status and emit structured attempt and post-rollback outcomes.
- Record provider-confirmed usage presence, cached input counts, and run budgets. Preserve actual provider-reported usage when failures contain measurements. Provide explicit attempt identifiers on every repair event.
- Add a versioned public export manifest once both contributors agree on the interface. Keep test output, source, prompts and audit reason text in the private artifact boundary.
- Finalize benchmark manifest and runner outputs. Export case IDs, trial statuses, hidden test counts, config, data split, and frozen calibration metadata.

## Future authenticated ingestion proposal

A future server endpoint can accept strict Studio telemetry for a pre-registered repository. The producer should use GitHub OIDC with scoped credentials or a scoped signing key. Verify repository identity, audience and token expiry before reading the bounded payload, validate the schema, and apply the same idempotency rules within a database transaction. Serve only approved exports through the public read model and retain a distinct restricted audit record for write decisions. Status codes should distinguish accepted, duplicate, conflict, malformed input, and unauthorized requests.
