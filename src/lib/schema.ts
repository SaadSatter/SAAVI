import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/);
const alias = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/);
const stamp = z.iso.datetime({ offset: true });
const amount = z.number().finite().nonnegative();
const count = amount.int().max(Number.MAX_SAFE_INTEGER);
const fraction = z.number().min(0).max(1);
const sha = z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i);
export const agentIds = ["generalist","correctness","security","assessor","repair","verify","verify_correctness","verify_security","verify_generalist"] as const;
export const actionIds = ["run_start","load","baseline","model_call","review_correctness","review_security","review_generalist","review_style","injection_guard","finding_rejected","consolidation","calibration","eligibility","repair_feedback","propose","apply","after_test","verify","discard","retain","final_test","publish","deadline","run"] as const;
export const outcomes = ["ok","failed","error","passed","missing","timeout","unavailable","eligible","ineligible","rejected","supported","unsupported","blocked","partial","complete","exceeded","pushed","head_changed","push_failed","no_changes","budget_exhausted","provider_error","malformed","malformed_response","unknown"] as const;
export const Source = z.enum(["demo","offline","production","benchmark"]);
const Repository = z.strictObject({id, alias});
const Usage = z.strictObject({input: count.optional(), output: count.optional(), cachedInput: count.optional(), reasoning: count.optional(), total: count.optional()}).superRefine((v, ctx) => {
  if ((v.cachedInput !== undefined && v.input !== undefined && v.cachedInput > v.input) ||
      (v.reasoning !== undefined && v.output !== undefined && v.reasoning > v.output) ||
      (v.total !== undefined && v.input !== undefined && v.output !== undefined && v.total !== v.input + v.output)) {
    ctx.addIssue({code:"custom", message:"Token counts are inconsistent"});
  }
});
const Model = {provider: id.optional(), model: id.optional(), effort: z.enum(["none","minimal","low","medium","high","xhigh","max"]).optional()};
const ModelCall = z.strictObject({index: count, agent: z.enum(agentIds).optional(), ...Model, promptVersion: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._+-]{0,79}$/).optional(), usage: Usage.optional(), latencyMs: amount.optional(), outcome: z.enum(outcomes)});
const Finding = z.strictObject({
  id, severity: z.enum(["critical","high","medium","low"]), category: z.enum(["correctness","security","mixed","other"]).optional(),
  reviewers: z.array(z.enum(["generalist","correctness","security"])).max(3),
  status: z.enum(["suggested","accepted","fixed","unresolved"]), confidence: fraction.optional(),
  band: z.enum(["uncalibrated","low","medium","high"]).optional(),
});
const Test = z.strictObject({outcome:z.enum(["passed","failed","missing","timeout","error"]), collected:count.optional(), durationMs:amount.optional(), exitCode:z.number().int().nullable().optional()});
const Verification = z.strictObject({findingId:id, patchId:id.optional(), reviewer:z.enum(["generalist","correctness","security"]), supported:z.boolean()});
const AuditEvent = z.strictObject({timestamp:stamp, action:z.enum(actionIds), outcome:z.enum(outcomes), agent:z.enum(agentIds).optional(), attempt:count.optional(), patchIds:z.array(id).max(200).optional(), findingIds:z.array(id).max(200).optional()});
const Repair = z.strictObject({id, attempt:count.optional(), outcome:z.enum(["validated","rejected","proposal_failed","unknown"]), reason:z.enum(["test_failed","verification_failed","apply_failed","invalid_proposal","rejected"]).optional(), findingIds:z.array(id).max(200), testOutcome:z.enum(["passed","failed","error"]).optional(), rollback:z.enum(["reported","failed"]).optional()});
const Run = z.strictObject({
  id, repoId:id, source: Source.exclude(["benchmark"]), status:z.enum(["complete","partial","failed","blocked"]),
  startedAt:stamp.optional(), finishedAt:stamp.optional(), durationMs:amount.optional(), pr:count.positive().optional(), headSha:sha.optional(),
  ...Model, configVersion:id.optional(), condition:z.enum(["generalist","dual","combined_generalist"]).optional(),
  budget:z.strictObject({calls:count.optional(), tokens:count.optional(), durationMs:amount.optional(), attempts:count.optional(), outputPerCall:count.optional(), timeoutMs:amount.optional()}).optional(),
  callCount:count.optional(), totalTokens:count.optional(), tokenBasis:z.enum(["provider","ledger"]).optional(), calls:z.array(ModelCall).max(1000), findings:z.array(Finding).max(1000).optional(),
  repairs:z.array(Repair).max(1000), tests:z.array(Test).max(1000), verifications:z.array(Verification).max(1000), events:z.array(AuditEvent).max(5000),
  publication:z.strictObject({outcome:z.enum(["pushed","head_changed","push_failed","no_changes","blocked"]), commitSha:sha.optional()}).optional(),
});
const Trial = z.strictObject({caseId:id, condition:z.enum(["generalist","dual"]), index:count.positive(), outcome:z.enum(["complete","failed","incomplete"]), failureKind:z.enum(["provider","timeout","checkout","budget","test","other"]).optional(), hiddenPassed:count.optional(), hiddenTotal:count.positive().optional(), detected:count.optional(), truePositives:count.optional(), labeledIssues:count.optional(), fixQuality:fraction.optional(), regression:z.boolean().optional(), durationMs:amount.optional(), totalTokens:count.optional(), calls:z.array(ModelCall).max(100).optional()}).superRefine((v,ctx)=>{
  if ((v.hiddenPassed !== undefined && (!v.hiddenTotal || v.hiddenPassed > v.hiddenTotal)) ||
    (v.truePositives !== undefined && ((v.detected !== undefined && v.truePositives > v.detected) || (v.labeledIssues !== undefined && v.truePositives > v.labeledIssues)))) {
    ctx.addIssue({code:"custom",message:"Trial measurements are inconsistent"});
  }
});
const Benchmark = z.strictObject({
  id, source:z.enum(["demo","benchmark"]), version:id, datasetVersion:id, trialsPerCase:count.positive().max(50), ...Model,
  calibrationVersion:id.optional(), calibrationFrozenAt:stamp.optional(), startedAt:stamp.optional(), aggregateReviewTokens:count.optional(), outputPerCall:count.optional(),
  cases:z.array(z.strictObject({id, alias, split:z.enum(["development","held-out"])})).max(2000),
  trials:z.array(Trial).max(10000),
  calibration:z.array(z.strictObject({split:z.enum(["development","held-out"]),condition:z.enum(["generalist","dual"]),band:z.enum(["low","medium","high"]), correct:count, samples:count.positive(), meanConfidence:fraction.optional()})).max(30),
});
export const DatasetSchema = z.strictObject({
  schemaVersion:z.literal("studio.telemetry.v1"),
  repositories:z.array(Repository).max(1000), runs:z.array(Run).max(5000), benchmarks:z.array(Benchmark).max(100),
}).superRefine((data,ctx)=>{
  const checkUnique = (ids:string[], path:(string|number)[]) => {
    if (new Set(ids).size !== ids.length) ctx.addIssue({code:"custom",path,message:"Duplicate identifiers"});
  };
  checkUnique(data.repositories.map(r=>r.id),["repositories"]);
  checkUnique(data.runs.map(r=>r.id),["runs"]);
  checkUnique(data.benchmarks.map(b=>b.id),["benchmarks"]);
  const repos = new Set(data.repositories.map(r=>r.id));
  data.runs.forEach((r,i)=>{
    if (!repos.has(r.repoId)) ctx.addIssue({code:"custom",path:["runs",i,"repoId"],message:"Unknown repository"});
    checkUnique(r.calls.map(c=>String(c.index)),["runs",i,"calls"]);
    checkUnique(r.findings?.map(f=>f.id) ?? [],["runs",i,"findings"]);
    checkUnique(r.repairs.map(p=>p.id),["runs",i,"repairs"]);
    if (r.startedAt && r.finishedAt && Date.parse(r.finishedAt)<Date.parse(r.startedAt)) ctx.addIssue({code:"custom",path:["runs",i,"finishedAt"],message:"Run finishes before it starts"});
  });
  data.benchmarks.forEach((b,i)=>{
    checkUnique(b.cases.map(c=>c.id),["benchmarks",i,"cases"]);
    checkUnique(b.trials.map(t=>`${t.caseId}:${t.condition}:${t.index}`),["benchmarks",i,"trials"]);
    checkUnique(b.calibration.map(t=>`${t.split}:${t.condition}:${t.band}`),["benchmarks",i,"calibration"]);
    const cases = new Set(b.cases.map(c=>c.id));
    b.trials.forEach((t,j)=>{
      checkUnique(t.calls?.map(c=>String(c.index)) ?? [],["benchmarks",i,"trials",j,"calls"]);
      if (!cases.has(t.caseId) || t.index > b.trialsPerCase) ctx.addIssue({code:"custom",path:["benchmarks",i,"trials",j],message:"Unknown case or trial index outside planned repetitions"});
    });
    if (b.calibration.some(c=>c.correct>c.samples)) ctx.addIssue({code:"custom",path:["benchmarks",i,"calibration"],message:"Correct labels exceed sample count"});
  });
});
export type Dataset = z.infer<typeof DatasetSchema>;
export type Run = z.infer<typeof Run>;
export type Repository = z.infer<typeof Repository>;
export type ModelCall = z.infer<typeof ModelCall>;
export type AuditEvent = z.infer<typeof AuditEvent>;
export type AgentId = typeof agentIds[number];
export type ActionId = typeof actionIds[number];
export type Benchmark = z.infer<typeof Benchmark>;
export type Trial = z.infer<typeof Trial>;
export type Source = z.infer<typeof Source>;
export const emptyDataset:Dataset = {schemaVersion:"studio.telemetry.v1",repositories:[],runs:[],benchmarks:[]};
