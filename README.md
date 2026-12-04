# SAAVI Studio

SAAVI Studio is a standalone Next.js product site and observability workspace for an autonomous, self-correcting code reviewer. It ships with 30 synthetic review runs across three repositories and 60 repeated benchmark trials. The workspace displays the selected dataset and identifies fixture costs as illustrative.

## Run locally

Use Node.js 22 or newer and pnpm 10.28.2.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000. The product landing page leads to the observability dashboard, architecture graph, agent explorer, repository history, run timelines, Evaluation Lab, and developer documentation.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:browser
```

Playwright launches a local dev server by default. Set `STUDIO_BROWSER_URL` to reuse an existing server. Set `STUDIO_SCREENSHOTS` to a directory to capture the screenshots. Set `STUDIO_BROWSER_CHANNEL=chrome` to use an existing Chrome installation.

## Import a run

Convert a native report locally by supplying an approved repository ID and display alias. An optional sibling `events.jsonl` adds the audit trail when the report lacks embedded events. Production is an explicit source selection for native imports whose provenance has been verified.

```sh
pnpm run import /path/to/report.json --audit /path/to/events.jsonl \
  --repo approved-repo --alias "Approved repository"
STUDIO_LOCAL_IMPORTS=1 pnpm dev --hostname 127.0.0.1
```

Select **Imported offline** in the dataset menu. A native Core demo report retains its demonstration label. Use the export command to produce Studio JSON for browser import or to create a sanitized artifact.

```sh
pnpm --silent run export /path/to/report.json \
  --repo approved-repo --alias "Approved repository" > studio.json
```

The browser's **Import JSON** control accepts an approved Studio export, such as [the synthetic example](examples/sanitized-telemetry.json). Imported records and the source selection persist in that browser profile. CLI imports persist in `.studio-data/` and require the local viewer opt-in. The two stores merge at view time.

## Deployment preparation

Vercel can detect the Next.js project and install the pinned pnpm dependencies from the lockfile. The hosted application serves synthetic fixtures and supports browser-local sanitized imports. The file-backed CLI store is local and the viewer bypasses it on Vercel. No credentials, database, model calls, hosted write endpoint, or cloud setup are required for the demonstration.

## Project references

- [Architecture](ARCHITECTURE.md)
- [Telemetry contract](DATA_CONTRACT.md)
- [Integration proposal](INTEGRATION.md)
- [Security and privacy](SECURITY.md)
- [Validation and screenshots](VALIDATION.md)
- [Independent review](INDEPENDENT_REVIEW.md)
