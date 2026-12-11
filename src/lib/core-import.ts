import { createHash } from "node:crypto";
import { z } from "zod";
import { actionIds, agentIds, outcomes, type AuditEvent, type Dataset, type ModelCall, type Run } from "./schema";
import { maxImportBytes, parseDataset, parseJson, validationMessage } from "./dataset";

const num = z.number().finite().nonnegative();
const int = num.int().max(Number.MAX_SAFE_INTEGER);
const stamp = z.iso.datetime({offset:true});
const str = z.string().max(160);
const rawFinding = z.object({
  id:str, reviewers:z.array(z.enum(["generalist","correctness","security"])).min(1).max(3),
  severity:z.enum(["low","medium","high","critical"]), raw_confidence:z.number().min(0).max(1),
  confidence_band:z.enum(["uncalibrated","low","medium","high"]), status:z.enum(["suggested","accepted","fixed","unresolved"]),
});
const rawEnvelope = z.object({
  schema_version:z.literal("1"), mode:z.enum(["demo","production"]),
  status:z.enum(["complete","partial","blocked"]),
  findings:z.array(rawFinding).max(1000),
  patches:z.array(z.object({id:str,finding_ids:z.array(str).max(200)})).max(1000),
  tests:z.array(z.object({outcome:z.enum(["passed","failed","missing","timeout","error"]),collected:int,duration_seconds:num,exit_code:z.number().int().nullable()})).max(1000),
  publication:z.object({outcome:z.enum(["pushed","head_changed","push_failed","no_changes","blocked"]),commit_sha:str.nullable()}).nullable(),
  metadata:z.object({model_id:str.optional(),provider:str.optional(),reasoning_effort:str.optional(),reviewer_mode:z.enum(["generalist","dual","combined_generalist"]).optional()}).optional(),
});
const rawEvent = z.object({
  timestamp:stamp, action:z.enum(actionIds), outcome:str, reason:z.string().max(2048).optional(),
  role:str.optional(), reviewer:str.optional(), call_index:int.optional(), provider:str.optional(), model:str.optional(),
  prompt_version:str.optional(), reasoning_effort:str.optional(), input_tokens:int.optional(), output_tokens:int.optional(),
  cached_input_tokens:int.optional(), reasoning_tokens:int.optional(), total_tokens:int.optional(), latency_seconds:num.optional(),
  attempt:int.optional(), patch_ids:z.array(str).max(200).optional(), finding_ids:z.array(str).max(200).optional(),
  max_repair_attempts:int.optional(), per_call_timeout_seconds:num.nullish(),
});
const rawReport = z.object({
  run:rawEnvelope,
  metadata:z.object({
    config_version:str.optional(), provider:str.optional(),model:str.optional(),head_sha:str.optional(),
    model_calls:int.optional(),tokens_used:int.optional(),elapsed_seconds:num.optional(),synthetic:z.boolean().optional(),
  }).optional(),
  events:z.array(rawEvent).max(5000).optional(),
  verification_verdicts:z.object({
    items:z.array(z.object({finding_id:str,patch_id:str.optional(),reviewer:z.enum(["generalist","correctness","security"]),supported:z.boolean()})).max(1000),
  }).optional(),
});

const errorOutcomes: Record<string, AuditEvent["outcome"]> = {
  ProviderTimeoutError:"timeout", TimeoutError:"timeout", BudgetExhausted:"budget_exhausted", ProviderError:"provider_error",
  MalformedResponseError:"malformed_response", IncompleteResponseError:"malformed_response", ReviewOutputError:"malformed", RepairOutputError:"malformed",
};
function normalizeOutcome(value: string): AuditEvent["outcome"] {
  return outcomes.find(outcome=>outcome === value) ?? (Object.hasOwn(errorOutcomes,value) ? errorOutcomes[value] : "unknown");
}
function normalizeAgent(role: string | undefined, version?: string) {
  if (version?.endsWith("+verify-v1")) return agentIds.find(id => id === `verify_${role}`) ?? "verify";
  return agentIds.find(id=>id === role);
}

function recognizedModel(value?: string) {
  return value === "gpt-5.6-luna" || value === "fake-model" ? value : undefined;
}
function recognizedProvider(value?: string) {
  return value === "openai" || value === "fake" ? value : undefined;
}
function recognizedEffort(value?: string) {
  return (["none","minimal","low","medium","high","xhigh","max"] as const).find(effort=>effort === value);
}
function recognizedPrompt(value?: string) {
  return value && /^(?:generalist|correctness|security|repair|assessor|verify)-v\d{1,3}(?:\+verify-v\d{1,3})?$/.test(value) ? value : undefined;
}
function approvedSha(value?: string | null) {
  return value && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(value) ? value : undefined;
}

type ImportOptions = {
  repoId:string; alias:string; source?:"offline"|"production"; runId?:string;
  pr?:number; includeSha?:boolean; audit?:string;
};
type SafeRawEvent = z.infer<typeof rawEvent>;
function parseCore<T>(schema: z.ZodType<T>, input: unknown, label: string):T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Error(`${label}: ${validationMessage(result.error.issues)}`);
  return result.data;
}
function parseAudit(text: string) {
  if (new TextEncoder().encode(text).length > maxImportBytes) throw new Error("Audit exceeds 2 MiB.");
  const lines = text.split(/\r?\n/).filter(line=>line.trim());
  if (lines.length > 5000) throw new Error("Audit exceeds 5,000 events.");
  return lines.map((line,i)=>parseCore(rawEvent,parseJson(line),`Audit event ${i+1}`));
}

function last<T>(items: T[]) {
  return items.at(-1);
}

function projectRepairs(events: AuditEvent[], patches: {id:string; findingIds:string[]}[]): Run["repairs"] {
  const records: Run["repairs"] = [];
  const proposals = events.filter(e=>e.action === "propose");
  for (const event of proposals) {
    const id = event.patchIds?.[0] ?? `proposal-${records.length+1}`;
    const related = events.filter(e=>e.patchIds?.includes(id));
    const after = last(related.filter(e=>e.action === "after_test"))?.outcome;
    const rollback = last(related.filter(e=>e.action === "discard"))?.outcome;
    const retained = related.some(e=>e.action === "retain" && e.outcome === "ok");
    const rejected = rollback !== undefined || related.some(e=>e.action === "retain" && e.outcome === "rejected");
    const verificationFailed = related.some(e=>e.action === "verify" && e.outcome === "unsupported");
    const applyFailed = related.some(e=>e.action === "apply" && e.outcome === "failed");
    const record:Run["repairs"][number] = {
      id, attempt:event.attempt, findingIds:event.findingIds ?? [],
      outcome: retained ? "validated" : event.outcome === "failed" ? "proposal_failed" : rejected ? "rejected" : "unknown",
      reason: after === "failed" ? "test_failed" : verificationFailed ? "verification_failed" : applyFailed ? "apply_failed" : rejected ? "rejected" : undefined,
      testOutcome:after === "passed" || after === "failed" || after === "error" ? after : undefined,
      rollback:rollback === "ok" ? "reported" : rollback === "failed" ? "failed" : undefined,
    };
    records.push(record);
  }
  for (const patch of patches) {
    if (!records.some(record=>record.id === patch.id)) records.push({...patch,outcome:"unknown"});
  }
  return records;
}

export function adaptCoreReport(input: unknown, options: ImportOptions): Dataset {
  const obj = input && typeof input === "object" ? input : {};
  const report = Object.hasOwn(obj,"run")
    ? parseCore(rawReport,input,"Invalid controller report v1")
    : {run:parseCore(rawEnvelope,input,"Invalid RunResult v1"),metadata:undefined,events:undefined,verification_verdicts:undefined};
  const {run,metadata} = report;
  if (run.status === "complete") {
    const passed = (test: (typeof run.tests)[number] | undefined) =>
      test?.outcome === "passed" && test.collected > 0;
    const fixed = run.findings.filter(finding => finding.status === "fixed");
    const changed = run.patches.length > 0 || fixed.length > 0;
    const unresolved = run.findings.some(finding => finding.status === "accepted" || finding.status === "unresolved");
    const missingPatch = fixed.some(finding => !run.patches.some(patch => patch.finding_ids.includes(finding.id)));
    if (!passed(run.tests[0]) || !passed(last(run.tests)) || unresolved || missingPatch
        || run.publication?.outcome === "blocked"
        || (changed && (run.tests.length < 2 || run.publication?.outcome !== "pushed" || !run.publication.commit_sha))) {
      throw new Error("Core report claims complete without the required baseline, final check, finding resolution, or publication evidence.");
    }
  }
  const external = options.audit === undefined ? undefined : parseAudit(options.audit);
  if (external && report.events?.length && JSON.stringify(external) !== JSON.stringify(report.events)) {
    throw new Error("The supplied audit disagrees with the events embedded in the report.");
  }
  const events = external ?? report.events ?? [];
  const foundIds = new Map<string,string>();
  const patchIds = new Map<string,string>();
  const reference = (map:Map<string,string>,prefix:string,value:string) => {
    const prior = map.get(value);
    if (prior) return prior;
    const id = `${prefix}-${map.size+1}`;
    map.set(value,id);
    return id;
  };
  const fid = (value:string) => reference(foundIds,"F",value);
  const pid = (value:string) => reference(patchIds,"P",value);
  if (new Set(run.findings.map(f=>f.id)).size !== run.findings.length) throw new Error("The Core report repeats finding identifiers.");
  const findings = run.findings.map(f=>({
    id:fid(f.id),severity:f.severity,reviewers:f.reviewers,status:f.status,confidence:f.raw_confidence,band:f.confidence_band,
    category:f.reviewers.includes("correctness") && f.reviewers.includes("security") ? "mixed" as const : f.reviewers.includes("security") ? "security" as const : f.reviewers.includes("correctness") ? "correctness" as const : undefined,
  }));
  function agent(event:SafeRawEvent) {
    if (event.action === "verify") return normalizeAgent(event.reviewer,`${event.reviewer}+verify-v1`);
    if (event.action === "propose" || event.action === "repair_feedback") return "repair";
    if (event.action.startsWith("review_")) return normalizeAgent(event.action.slice(7));
    return normalizeAgent(event.role,event.prompt_version);
  }
  const projectedEvents:AuditEvent[] = events.map(e=>({
    timestamp:e.timestamp, action:e.action,outcome:normalizeOutcome(e.outcome),agent:agent(e),
    attempt:e.attempt ?? (e.action === "propose" && /^attempt [12](?:$|:)/.test(e.reason ?? "") ? Number(e.reason?.[8]) : undefined),
    patchIds:e.patch_ids?.map(pid),findingIds:e.finding_ids?.map(fid),
  }));
  const start = events.find(e=>e.action === "run_start");
  const finish = last(events.filter(e=>e.action === "run"));
  const calls:ModelCall[] = events.filter(e=>e.action==="model_call").map(e=>{
    const outcome = normalizeOutcome(e.outcome);
    const unknownUsage = outcome !== "ok" && !e.input_tokens && !e.output_tokens && !e.total_tokens;
    if (e.call_index === undefined) throw new Error("A model_call event is missing its call index.");
    return {
      index:e.call_index,agent:agent(e),outcome,model:recognizedModel(e.model),provider:recognizedProvider(e.provider),
      effort:recognizedEffort(e.reasoning_effort),promptVersion:recognizedPrompt(e.prompt_version),
      latencyMs:e.latency_seconds === undefined ? undefined : e.latency_seconds*1000,
      usage:unknownUsage ? undefined : {
        input:e.input_tokens,output:e.output_tokens,cachedInput:e.cached_input_tokens,total:e.total_tokens,
        reasoning:outcome === "ok" || e.reasoning_tokens ? e.reasoning_tokens : undefined,
      },
    };
  });
  const projection:Omit<Run,"id"> = {
    repoId:options.repoId,source:run.mode === "demo" || metadata?.synthetic ? "demo" : options.source ?? "offline",
    status:run.status, startedAt:start?.timestamp,finishedAt:finish?.timestamp,
    durationMs:metadata?.elapsed_seconds !== undefined ? metadata.elapsed_seconds*1000 : undefined,
    pr:options.pr,headSha:options.includeSha ? approvedSha(metadata?.head_sha) : undefined,
    provider:recognizedProvider(start?.provider ?? metadata?.provider ?? run.metadata?.provider),
    model:recognizedModel(start?.model ?? metadata?.model ?? run.metadata?.model_id),
    effort:recognizedEffort(start?.reasoning_effort ?? run.metadata?.reasoning_effort),
    configVersion:metadata?.config_version === "1" ? "1" : undefined, condition:run.metadata?.reviewer_mode,
    budget:start ? {attempts:start.max_repair_attempts,timeoutMs:start.per_call_timeout_seconds == null ? undefined : start.per_call_timeout_seconds*1000} : undefined,
    callCount:metadata?.model_calls,
    // The v1 run aggregate is a ledger charge, which may omit usage that the provider never returned.
    totalTokens:metadata?.tokens_used,tokenBasis:metadata?.tokens_used === undefined ? undefined : "ledger",
    calls,findings,repairs:projectRepairs(projectedEvents,run.patches.map(p=>({id:pid(p.id),findingIds:p.finding_ids.map(fid)}))),
    tests:run.tests.map(t=>({outcome:t.outcome,collected:t.collected,exitCode:t.exit_code,durationMs:t.duration_seconds*1000})),
    verifications:report.verification_verdicts?.items.map(v=>({findingId:fid(v.finding_id),patchId:v.patch_id ? pid(v.patch_id) : undefined,reviewer:v.reviewer,supported:v.supported})) ?? [],
    events:projectedEvents,
    publication:run.publication ? {outcome:run.publication.outcome,commitSha:options.includeSha ? approvedSha(run.publication.commit_sha) : undefined} : undefined,
  };
  const fingerprint = createHash("sha256").update(JSON.stringify({
    ...projection, source:undefined, pr:undefined, headSha:undefined,
    publication:projection.publication ? {outcome:projection.publication.outcome} : undefined,
  })).digest("hex").slice(0, 24);
  return parseDataset({schemaVersion:"studio.telemetry.v1",repositories:[{id:options.repoId,alias:options.alias}],runs:[{id:options.runId ?? `core-${fingerprint}`,...projection}],benchmarks:[]});
}
