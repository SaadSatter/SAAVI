import { DatasetSchema, type Dataset, type Source } from "./schema";

export const maxImportBytes = 2 * 1024 * 1024;
const credentialShape = /(?:^|[ ._-])(?:sk-(?:ant-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{10,}|github_pat_[A-Za-z0-9_]{10,}|(?:AKIA|ASIA)[A-Z0-9]{16}|xox[abprs]-[A-Za-z0-9-]{10,})(?:$|[ ._-])/;

export function parseJson(text: string): unknown {
  if (new TextEncoder().encode(text).length > maxImportBytes) throw new Error("Artifact exceeds the 2 MiB limit.");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON.");
  }
}

function hasCredentialShape(value: unknown): boolean {
  if (typeof value === "string") return credentialShape.test(value);
  if (Array.isArray(value)) return value.some(hasCredentialShape);
  return !!value && typeof value === "object" && Object.values(value).some(hasCredentialShape);
}

export function validationMessage(issues: readonly {path: readonly PropertyKey[]; code: string; message: string}[]) {
  return issues.slice(0, 5).map(issue => {
    const path = issue.path.join(".") || "root";
    const detail = issue.code === "custom" ? issue.message : issue.code.replaceAll("_", " ");
    return `${path}: ${detail}`;
  }).join("; ");
}

export function parseDataset(value: unknown): Dataset {
  const parsed = DatasetSchema.safeParse(value);
  if (!parsed.success) throw new Error(`Invalid telemetry. ${validationMessage(parsed.error.issues)}`);
  if (hasCredentialShape(parsed.data)) throw new Error("A telemetry field resembles a credential.");
  return parsed.data;
}

export function selectSource(data: Dataset, source: Source): Dataset {
  const runs = data.runs.filter(run => run.source === source);
  const ids = new Set(runs.map(run => run.repoId));
  return {
    schemaVersion: data.schemaVersion,
    runs,
    repositories: data.repositories.filter(repo => ids.has(repo.id)),
    benchmarks: data.benchmarks.filter(benchmark => benchmark.source === source),
  };
}

export function mergeDatasets(existing: Dataset, incoming: Dataset) {
  function merge<T extends {id: string}>(kind: string, base: T[], more: T[]) {
    const records = new Map(base.map(item => [item.id,item]));
    let duplicates = 0;
    for (const item of more) {
      const prior = records.get(item.id);
      if (prior) {
        if (JSON.stringify(prior) !== JSON.stringify(item)) throw new Error(`Conflicting ${kind} identifier. Use a distinct approved identifier or the original telemetry.`);
        duplicates++;
      } else {
        records.set(item.id, item);
      }
    }
    return {items: Array.from(records.values()), added: more.length - duplicates, duplicates};
  }
  const repositories = merge("repository", existing.repositories, incoming.repositories);
  const runs = merge("run", existing.runs, incoming.runs);
  const benchmarks = merge("benchmark", existing.benchmarks, incoming.benchmarks);
  const dataset = parseDataset({ schemaVersion:"studio.telemetry.v1", repositories:repositories.items, runs:runs.items, benchmarks:benchmarks.items });
  return {dataset, added:runs.added+benchmarks.added, duplicates:runs.duplicates+benchmarks.duplicates};
}
