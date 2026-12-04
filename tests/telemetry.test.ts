import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { adaptCoreReport } from "../src/lib/core-import";
import { maxImportBytes, mergeDatasets, parseDataset, parseJson, selectSource } from "../src/lib/dataset";
import { demoDataset } from "../src/lib/demo";
import { LocalTelemetryStorage } from "../src/lib/local-storage";
import { demoModel, estimateCall, runCost, runTokens, validatedRepairs } from "../src/lib/metrics";
import { emptyDataset, type ModelCall } from "../src/lib/schema";

const opts = {repoId:"approved-repo",alias:"Approved repo"};
const timestamp = "2026-11-30T14:35:00Z";
const privateMarker = "fixture-private/source-and-prompt";
const baseline = {outcome:"passed",collected:24,duration_seconds:1.4,exit_code:0,output_ref:privateMarker};
const snapshot = {
  run:{
    schema_version:"1",mode:"production",status:"complete",reason:privateMarker,
    metadata:{reviewer_mode:"dual", key:privateMarker}, publication:{outcome:"pushed",reason:privateMarker,commit_sha:"a".repeat(40)},
    findings:[{id:privateMarker,reviewers:["correctness"],severity:"high",raw_confidence:0.95,confidence_band:"high",status:"fixed",file:privateMarker,evidence:privateMarker}],
    tests:[baseline,baseline],patches:[{id:privateMarker,finding_ids:[privateMarker],unified_diff:privateMarker}],
  },
  metadata:{config_version:"1",provider:"openai",model:"gpt-5.6-luna",head_sha:"b".repeat(40),model_calls:1,tokens_used:120,elapsed_seconds:18.25,synthetic:false,artifacts:{baseline:privateMarker}},
  events:[
    {timestamp,action:"run_start",outcome:"ok",reason:"",per_call_timeout_seconds:null},
    {timestamp,action:"model_call",outcome:"ok",reason:"",role:"correctness",call_index:1,prompt_version:"correctness-v1+verify-v1",model:"gpt-5.6-luna",provider:"openai",input_tokens:100,output_tokens:20,reasoning_tokens:8,latency_seconds:0.2,private_reasoning:privateMarker},
    {timestamp,action:"propose",outcome:"ok",reason:"attempt 1",patch_ids:[privateMarker],finding_ids:[privateMarker]},
    {timestamp,action:"after_test",outcome:"passed",reason:"",patch_ids:[privateMarker],output_ref:privateMarker},
    {timestamp,action:"retain",outcome:"ok",reason:"",patch_ids:[privateMarker],finding_ids:[privateMarker]},
    {timestamp,action:"run",outcome:"complete",reason:privateMarker},
  ],
  verification_verdicts:{items:[{finding_id:privateMarker,patch_id:privateMarker,reviewer:"correctness",supported:true,evidence:privateMarker}]},
};
const countFixture:ModelCall = {index:1,...demoModel,outcome:"ok",usage:{input:1000,cachedInput:400,output:100,reasoning:70,total:1100}};

describe("telemetry accounting",()=>{
  it("bills cached input separately and includes reasoning in output only once",()=>{
    expect(estimateCall(countFixture,"demo")).toBeCloseTo(0.0027,12);
    expect(estimateCall(countFixture,"production")).toBeUndefined();
    expect(estimateCall({...countFixture,usage:{input:1000,output:100}},"demo")).toBeUndefined();
  });
  it("keeps missing run usage and partial pricing unknown",()=>{
    expect(runCost(demoDataset.runs[0])).toBeGreaterThan(0);
    expect(runCost(demoDataset.runs[5])).toBeUndefined();
    expect(runTokens(demoDataset.runs[5])).toBeUndefined();
    expect(validatedRepairs(demoDataset.runs[0])).toBe(1);
  });
  it("validates all demo measurements and isolates data sources",()=>{
    const parsed=parseDataset(demoDataset);
    expect(parsed.runs).toHaveLength(30);
    expect(selectSource(parsed,"production").runs).toHaveLength(0);
    expect(selectSource(parsed,"benchmark").benchmarks).toHaveLength(0);
  });
});

describe("Core report projection",()=>{
  it("maps v1 model calls and timestamps without leaking private fields",()=>{
    const audit = snapshot.events.map(e=>JSON.stringify(e)).join("\n");
    const result=adaptCoreReport(snapshot,{...opts,audit});
    const run=result.runs[0];
    expect(run).toMatchObject({source:"offline", startedAt:timestamp,finishedAt:timestamp,durationMs:18250,tokenBasis:"ledger",totalTokens:120});
    expect(runTokens(run)).toBe(120);
    expect(run.calls[0]).toMatchObject({agent:"verify_correctness",usage:{input:100,output:20,reasoning:8}});
    expect(run.repairs[0]).toMatchObject({attempt:1,outcome:"validated",findingIds:["F-1"],testOutcome:"passed"});
    expect(run.verifications[0]).toMatchObject({findingId:"F-1",patchId:"P-1",supported:true});
    expect(JSON.stringify(result)).not.toContain(privateMarker);
    expect(JSON.stringify(result)).not.toMatch(/unified_diff|private_reasoning|output_ref|[ab]{40}/);
    expect(adaptCoreReport(snapshot,{...opts,pr:9,includeSha:true}).runs[0]).toMatchObject({id:run.id,pr:9,headSha:"b".repeat(40)});
    expect(result).toEqual(adaptCoreReport(snapshot,opts));
  });
  it("preserves a ledger observation but omits ambiguous failed-call zero usage",()=>{
    const input=structuredClone(snapshot);
    Object.assign(input.events[1],{outcome:"ProviderTimeoutError",input_tokens:0,output_tokens:0,reasoning_tokens:0});
    const run=adaptCoreReport(input,opts).runs[0];
    expect(run.calls[0].usage).toBeUndefined();
    expect(run.totalTokens).toBe(120);
    expect(runTokens(run)).toBeUndefined();
    expect(runCost(run)).toBeUndefined();
  });
  it("imports a bare demo envelope without inventing events or runtime",()=>{
    const run=adaptCoreReport({...snapshot.run,mode:"demo",status:"blocked",findings:[],tests:[],patches:[],publication:null},opts).runs[0];
    expect(run).toMatchObject({source:"demo",status:"blocked",events:[]});
    expect(run.startedAt).toBeUndefined();
    expect(run.durationMs).toBeUndefined();
  });
  it("rejects unknown versions, malformed audit, and mismatched embedded events",()=>{
    expect(()=>adaptCoreReport({...snapshot,run:{...snapshot.run,schema_version:"2"}},opts)).toThrow("Invalid controller report v1");
    expect(()=>adaptCoreReport({...snapshot,run:{...snapshot.run,tests:[]}},opts)).toThrow("claims complete");
    expect(()=>adaptCoreReport(snapshot,{...opts,audit:"not JSON"})).toThrow("Invalid JSON");
    expect(()=>adaptCoreReport(snapshot,{...opts,audit:JSON.stringify(snapshot.events[0])})).toThrow("disagrees");
  });
});

describe("storage and security boundary",()=>{
  it("imports once and rejects conflicting payloads atomically",async ()=>{
    const directory=await mkdtemp(join(tmpdir(),"studio-test-"));
    try {
      const data=adaptCoreReport(snapshot,opts);
      const storage=new LocalTelemetryStorage(directory);
      expect((await storage.import(data)).added).toBe(1);
      expect((await storage.import(data)).duplicates).toBe(1);
      expect(await new LocalTelemetryStorage(directory).read()).toEqual(data);
      const changed=structuredClone(data);
      changed.runs[0].durationMs=20000;
      await expect(storage.import(changed)).rejects.toThrow("Conflicting run");
      expect(await storage.read()).toEqual(data);
    } finally {
      await rm(directory,{recursive:true,force:true});
    }
  });
  it("rejects unknown keys, unsafe aliases, credential-shaped IDs and oversized input",()=>{
    expect(()=>parseDataset({...emptyDataset,secret:privateMarker})).toThrow("Invalid telemetry");
    expect(()=>parseDataset({...emptyDataset,repositories:[{id:"repo",alias:"<img src=x>"}]})).toThrow();
    expect(()=>parseDataset({...emptyDataset,repositories:[{id:"ghp_abcdefghij1234567890",alias:"Repo"}]})).toThrow("credential");
    expect(()=>parseJson(" ".repeat(maxImportBytes+1))).toThrow("2 MiB");
    expect(mergeDatasets(emptyDataset,parseDataset(demoDataset)).added).toBe(31);
  });
});
