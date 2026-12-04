import { demoModel } from "./metrics";
import type { AuditEvent, Benchmark, Dataset, ModelCall, Run } from "./schema";

const repositories = [
  {id:"demo-meridian", alias:"meridian-api"},
  {id:"demo-orbit", alias:"orbit-web"},
  {id:"demo-relay", alias:"relay-worker"},
];

const statuses: Run["status"][] = ["complete","partial","complete","blocked","complete","failed","complete","complete","partial","complete","blocked","complete"];
// Clustered so the synthetic activity chart shows a realistic weekly cadence.
const dayOffsets = [0,0,0,1,2,2,4,5,5,5,7,8,9,9,11,12,12,12,14,15,16,16,19,20,21,21,23,26,27,29];
function demoRun(index: number): Run {
  const seed = index + 1;
  const status = statuses[index % statuses.length];
  const offsetDays = dayOffsets[index % dayOffsets.length] + 30 * Math.floor(index / dayOffsets.length);
  const start = Date.UTC(2026, 11, 2 - offsetDays, 14, (75 - index * 7) % 60);
  const timestamp = (seconds:number) => new Date(start + seconds * 1000).toISOString();
  const findings: NonNullable<Run["findings"]> = [
    {id:"F-1",severity:seed % 6 === 0 ? "critical" : "high",category:"correctness",reviewers:["correctness"],status:"accepted",confidence:0.92,band:"high"},
    {id:"F-2",severity:seed % 3 === 0 ? "low" : "medium",category:"security",reviewers:["security"],status:"suggested",confidence:0.57,band:"medium"},
  ];
  if (seed % 5 === 0) findings.pop();
  const run:Run = {
    id:`run-${1042-index}`, repoId:repositories[(index + Math.floor(index/5)) % 3].id, source:"demo", status,
    ...demoModel, configVersion:"1", condition:"dual", startedAt:timestamp(0), pr:164-index*2,
    budget:{calls:8,tokens:250000,durationMs:600000,attempts:2,outputPerCall:25000,timeoutMs:120000},
    calls:[], findings, repairs:[], tests:[], verifications:[], events:[],
  };
  const add = (at:number, action:AuditEvent["action"], outcome:AuditEvent["outcome"], refs:Partial<AuditEvent>={}) =>
    run.events.push({timestamp:timestamp(at),action,outcome,...refs});
  function call(at:number, agent: NonNullable<ModelCall["agent"]>, latencyMs:number, failed = false) {
    const input = 6700 + ((seed * 1217 + run.calls.length * 3379) % 31100);
    const output = 810 + ((seed * 389 + run.calls.length * 269) % 2200);
    const outcome = failed ? "timeout" : "ok";
    run.calls.push({index:run.calls.length+1,agent,...demoModel,promptVersion:agent === "verify_correctness" ? "correctness-v1+verify-v1" : `${agent}-v1`,latencyMs,outcome,
      usage: failed ? undefined : {input,output,total:input+output,cachedInput:run.calls.length ? Math.floor(input/5) : 0,reasoning:Math.floor(output/3)}});
    add(at,"model_call",outcome,{agent});
  }
  const finish = (at:number) => {
    add(at,"run",status);
    run.finishedAt = timestamp(at);
    run.durationMs = at*1000;
    run.callCount = run.calls.length;
    return run;
  };

  add(0,"run_start","ok");
  add(4,"load","ok");
  run.tests.push({outcome:"passed",collected:48+seed,exitCode:0,durationMs:9000+seed*120});
  add(15+seed*0.12,"baseline","passed");
  const reviewEnd = 39 + (seed*11)%38;
  call(reviewEnd,"correctness", (reviewEnd-18)*1000, status === "failed");
  add(reviewEnd+1,"review_correctness",status === "failed" ? "failed" : "ok",{agent:"correctness"});
  if (status === "failed") {
    delete run.findings;
    return finish(reviewEnd+3);
  }
  call(reviewEnd+16,"security",14500);
  add(reviewEnd+17,"review_security","ok",{agent:"security"});
  add(reviewEnd+18,"consolidation","ok");
  add(reviewEnd+19,"calibration","ok");
  add(reviewEnd+20,"eligibility","eligible",{findingIds:["F-1"]});
  let at = reviewEnd+21;
  function attempt(number: number, rejected: boolean) {
    const patch = {attempt:number,patchIds:[`P-${number}`],findingIds:["F-1"]};
    const generation = 20 + (seed * 7) % 25;
    at += generation;
    call(at,"repair",generation*1000);
    add(++at,"propose","ok",patch);
    add(++at,"apply","ok",patch);
    at += 12;
    add(at,"after_test",rejected ? "failed" : "passed",patch);
    run.tests.push({outcome:rejected ? "failed" : "passed",collected:48+seed,exitCode:rejected ? 1 : 0,durationMs:11900});
    if (rejected) {
      add(++at,"discard","ok",patch);
      add(++at,"repair_feedback","ok",patch);
      run.repairs.push({id:`P-${number}`,attempt:number,findingIds:["F-1"],outcome:"rejected",reason:"test_failed",testOutcome:"failed",rollback:"reported"});
      return;
    }
    at += 16;
    call(at,"verify_correctness",15000);
    add(++at,"verify","supported",{...patch,agent:"verify_correctness"});
    add(++at,"retain","ok",patch);
    run.verifications.push({findingId:"F-1",patchId:`P-${number}`,reviewer:"correctness",supported:true});
    run.repairs.push({id:`P-${number}`,attempt:number,findingIds:["F-1"],outcome:"validated",testOutcome:"passed"});
  }
  const retry = index === 0 || index % 7 === 0;
  if (retry) attempt(1,true);
  attempt(retry ? 2 : 1,status === "partial");
  if (status === "partial") {
    at += 14;
    add(at,"final_test","passed");
    run.tests.push({outcome:"passed",collected:48+seed,exitCode:0,durationMs:12600});
    findings[0].status = "unresolved";
    return finish(at+1);
  }
  run.publication = {outcome:status === "blocked" ? "blocked" : "pushed"};
  if (status === "complete") {
    findings[0].status = "fixed";
    run.publication.commitSha = seed.toString(16).padStart(40,"a");
  }
  if (index % 4 !== 1) run.headSha = seed.toString(16).padStart(40,"b");
  add(at+4,"publish",run.publication.outcome);
  const completed = finish(at+5);
  if (index === 8) delete completed.durationMs;
  if (index === 17 && completed.calls[1].usage) delete completed.calls[1].usage.cachedInput;
  return completed;
}

const cases: Benchmark["cases"] = [
  {id:"pagination",alias:"Pagination boundaries",split:"development"},
  {id:"queue",alias:"Queue cancellation",split:"development"},
  {id:"clock",alias:"Clock rollover",split:"development"},
  {id:"filters",alias:"Empty filter set",split:"held-out"},
  {id:"replay",alias:"Event replay ordering",split:"held-out"},
  {id:"cache",alias:"Cache key normalization",split:"held-out"},
];
const conditions = ["generalist","dual"] as const;
const calibration: Benchmark["calibration"] = [];
for (const split of ["development","held-out"] as const) {
  for (const condition of conditions) {
    for (const [i,band] of (["low","medium","high"] as const).entries()) {
      const samples = 8+i*3+(split === "development" ? 4 : 0);
      calibration.push({split,condition,band,samples,correct:Math.floor(samples*(0.32 + i*0.28 + (condition === "dual" ? 0.07 : 0))),meanConfidence:0.35+i*0.28});
    }
  }
}
const benchmark:Benchmark = {
  id:"demo-review-bench",source:"demo",version:"fixture-v1",datasetVersion:"synthetic-cases-v1",trialsPerCase:5,...demoModel,
  calibrationVersion:"fixture-calibration-v1",calibrationFrozenAt:"2026-11-04T15:00:00Z",startedAt:"2026-11-05T15:00:00Z",
  aggregateReviewTokens:250000,outputPerCall:25000,cases,calibration,
  trials:cases.flatMap((c,i)=>conditions.flatMap((condition,j)=>Array.from({length:5},(_,t)=>{
    const failed = (i*11+j*5+t) % 23 === 9;
    const incomplete = (i*7+j*5+t) % 29 === 13;
    const hiddenPassed = (i*2+j*3+t)%5 < (j === 0 ? 3 : 4) ? 12 : 8+(i+t)%4;
    const callList:ModelCall[] = Array.from({length:j+1},(_,k)=>({
      index:k+1,agent:j === 0 ? "generalist" : k === 0 ? "correctness" : "security",
      ...demoModel,outcome:"ok",usage:{input:6400+i*997+t*163+k*1571,cachedInput:k*1200,output:900+t*103+k*122},
    }));
    return {
      caseId:c.id,condition,index:t+1,outcome:failed ? "failed" : incomplete ? "incomplete" : "complete",
      failureKind:failed ? "provider" : undefined,
      hiddenPassed:failed || incomplete ? undefined : hiddenPassed,hiddenTotal:failed || incomplete ? undefined : 12,
      detected:failed || incomplete ? undefined : 2+i%3+j,
      truePositives:failed || incomplete ? undefined : 1+(i+t+j)%2,
      labeledIssues:3,fixQuality:failed || incomplete ? undefined : hiddenPassed/12,
      regression:failed || incomplete ? undefined : (i+j+t)%11===10,
      durationMs:failed || incomplete ? undefined : (47+i*5+j*9+t*3)*1000,
      calls:failed || incomplete ? undefined : callList,
      totalTokens:failed || incomplete ? undefined : callList.reduce((sum,call)=>sum+(call.usage?.input ?? 0)+(call.usage?.output ?? 0),0),
    };
  }))),
};
export const demoDataset:Dataset = {schemaVersion:"studio.telemetry.v1",repositories,runs:Array.from({length:30},(_,i)=>demoRun(i)),benchmarks:[benchmark]};
