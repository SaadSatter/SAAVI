import { parseArgs } from "node:util";
import { adaptCoreReport } from "../src/lib/core-import";
import { mergeDatasets,parseDataset,parseJson } from "../src/lib/dataset";
import { demoDataset } from "../src/lib/demo";
import { LocalTelemetryStorage, readArtifact } from "../src/lib/local-storage";

async function main() {
  const {positionals,values} = parseArgs({allowPositionals:true,options:{
    audit:{type:"string"},repo:{type:"string"},alias:{type:"string"},"run-id":{type:"string"},
    source:{type:"string"},pr:{type:"string"},"include-sha":{type:"boolean"},export:{type:"boolean"},
  }});
  if (positionals.length !== 1) throw new Error("Pass one report.json or studio.telemetry.v1 JSON file.");
  const artifact = parseJson(await readArtifact(positionals[0]));
  if (values.source !== undefined && values.source !== "offline" && values.source !== "production") {
    throw new Error("Core report source must be offline or production.");
  }
  if (values.pr !== undefined && !/^[1-9]\d*$/.test(values.pr)) throw new Error("Use a positive integer for an approved PR number.");
  const normalized = artifact !== null && typeof artifact === "object" && "schemaVersion" in artifact;
  if (normalized && Object.entries(values).some(([key,value]) => key !== "export" && value !== undefined)) {
    throw new Error("Core report mapping options apply only to native Core artifacts.");
  }
  if (!normalized && (!values.repo || !values.alias)) throw new Error("Native reports require an approved --repo identifier and --alias.");
  const data = normalized ? parseDataset(artifact) : adaptCoreReport(artifact,{
    repoId:values.repo!,alias:values.alias!,runId:values["run-id"],source:values.source,
    includeSha:values["include-sha"],pr:values.pr === undefined ? undefined : Number(values.pr),
    audit:values.audit ? await readArtifact(values.audit) : undefined,
  });
  if (values.export) {
    process.stdout.write(JSON.stringify(data,null,2)+"\n");
    return;
  }
  mergeDatasets(demoDataset,data);
  const {added,duplicates} = await new LocalTelemetryStorage().import(data);
  process.stdout.write(`Stored ${added} new run/benchmark record(s). ${duplicates} duplicate(s).\n`);
}

main().catch(error=>{
  const message = error instanceof Error && "code" in error ? "Unable to read or write the local telemetry files." : (error instanceof Error ? error.message : "Import failed.");
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
