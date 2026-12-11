import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";
import { CopyCode } from "./copy-code";
import "./docs.css";

const sections = [
  ["core","SAAVI Core"],["configuration","Configuration"],["telemetry","Telemetry ingestion"],
  ["actions","GitHub Actions"],["privacy","Security and privacy"],["methodology","Evaluation methodology"],
];
export default function Documentation() {
  return <div className="doc-page">
    <header className="page-header">
      <div className="eyebrow"><BookOpen size={15}/> DEVELOPER GUIDE</div>
      <h1 className="page-title">Documentation</h1>
      <p className="page-description">Run the offline scaffold, import telemetry, and understand how SAAVI accounts for review evidence.</p>
    </header>
    <div className="doc-grid">
      <aside className="panel doc-index" aria-label="On this page">
        <strong>On this page</strong>
        {sections.map(([id,label])=><a key={id} href={`#${id}`}>{label}<ChevronRight size={14}/></a>)}
      </aside>
      <div className="doc-sections">
        <section className="panel" id="core">
          <h2>SAAVI Core</h2>
          <p>SAAVI’s final architecture pairs one combined generalist reviewer (correctness, security and style in one pass) with a separate repair agent. Findings above 0.25 raw confidence go to repair; tests and reviewer verification gate every kept change. See the <Link href="/final-architecture">final architecture</Link>. Core includes live GitHub, Docker sandbox and publication adapters; one controlled smoke run has reviewed, repaired, tested and published a fix end to end. This is not a benchmark result.</p>
          <CopyCode code={"# From the Core SAAVI directory\nPYTHONPATH=src python3 -m reviewer.cli --demo --output work/demo\nPYTHONPATH=src python3 -m reviewer.cli --check --config config.example.json"}/>
          <p>Set <code>reviewer_mode</code> to <code>combined_generalist</code> to run the final architecture. The demo emits a synthetic blocked report. The readiness check reports unmet dependencies and exits 7 when setup is incomplete. Explore the implemented boundaries in the <Link href="/architecture">architecture graph</Link>.</p>
        </section>
        <section className="panel" id="configuration">
          <h2>Configuration</h2>
          <p>Core config v1 selects the model, reasoning effort, command arguments, time and token ceilings, calibration artifact, and write policy. The example config uses medium reasoning effort, two repair attempts, and disabled GitHub writes. Studio prefers execution-record model settings when available.</p>
        </section>
        <section className="panel" id="telemetry">
          <h2>Telemetry ingestion</h2>
          <p>Use the CLI with a native v1 report and its optional sibling <code>events.jsonl</code>. Supply an approved repository identifier and display alias. Select <strong>Offline tests</strong> in Studio after importing ordinary Core reports.</p>
          <CopyCode code={'pnpm run import ./report.json --audit ./events.jsonl \\\n  --repo approved-repo --alias "Approved repository"\nSTUDIO_LOCAL_IMPORTS=1 pnpm dev'}/>
          <p>For downloads and browser import, generate the allowlisted Studio export. Review aliases and identifiers before sharing.</p>
          <CopyCode code={'pnpm --silent run export ./report.json \\\n  --repo approved-repo --alias "Approved repository" > studio.json'}/>
        </section>
        <section className="panel" id="actions">
          <h2>GitHub Actions</h2>
          <p><span className="tag">Proposed live integration</span></p>
          <p>The example workflow sanitizes an existing native report artifact and uploads one Studio JSON file. The Core execution job, credentials and production adapters require separate integration work. Studio accepts the downloaded export through the browser import or CLI.</p>
        </section>
        <section className="panel" id="privacy">
          <h2>Security and privacy</h2>
          <p>Studio retains structured statuses, counts, timestamps and approved identifiers. The native importer drops raw source, prompts, unstructured explanations, diffs, test output and private links. Browser imports use this browser’s storage. CLI imports use an ignored local data directory and require explicit opt-in to display through Next.js.</p>
        </section>
        <section className="panel" id="methodology">
          <h2>Evaluation methodology</h2>
          <p>Compare a single generalist against dual specialists per benchmark case. A successful trial passes all hidden tests. The separate fractional test metric measures how many hidden tests passed when counts are available.</p>
          <p>pass<sup>k</sup> averages C(successes, k) / C(trials, k) across cases with at least k recorded trials, including failed and incomplete trial rows in the denominator. See the <Link href="/evaluation">Evaluation Lab</Link> for fixture data and coverage.</p>
        </section>
      </div>
    </div>
  </div>;
}
