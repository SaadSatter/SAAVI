# Shared frontend interface

- `useStudio()` from `@/lib/studio` returns `{ dataset: Dataset, source: Source, setSource: (source: Source) => void, importJson: (text: string) => Promise<{added: number; duplicates: number}> }`. Dataset is filtered by selected source (demo includes its demo benchmark). Source values are demo, offline, production, benchmark. Shared banner and source picker in shell.
- `@/lib/metrics` exports `estimateCall(call, source): number | undefined` (USD), `runCost(run): number | undefined`, `runTokens(run): number | undefined`, `callTokens(call): number | undefined`, `validatedRepairs(run): number`. A missing cost propagates to run totals. Baseline zero calls can have zero cost.
- Routes: /, /architecture, /dashboard, /agents, /agents/[id], /repositories, /repositories/[id], /runs, /runs/[id], /evaluation, /docs.
