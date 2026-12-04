import {
  Activity, Archive, Boxes, Braces, ClipboardCheck, Code2, FlaskConical, GitPullRequest,
  GitPullRequestArrow, Merge, Scale, ShieldCheck, Wrench,
} from "lucide-react";
import type { AgentId } from "@/lib/schema";

export type ComponentKind = "integration" | "control" | "model" | "boundary";
export type Implementation = "Implemented / Live Validated" | "Implemented / Live Exercised" | "Implemented / Offline Validated" | "Proposed";
type Component = {
  name: string;
  short: string;
  kind: ComponentKind;
  implementation: Implementation;
  icon: typeof Activity;
  summary: string;
  input: string;
  output: string;
  trust: string;
  constraints: string;
  failure: string;
  relationship: string;
  prompt?: string;
  modelRoles?: AgentId[];
};

export const kinds: Record<ComponentKind, string> = {
  integration: "External integration",
  control: "Deterministic",
  model: "Model-powered",
  boundary: "Security boundary",
};

export const components = {
  github: {
    name: "GitHub pull request", short: "Pull request", kind: "integration", implementation: "Implemented / Live Validated", icon: GitPullRequest,
    summary: "The GitHub repository adapter accepts an open, unmerged github.com pull request URL and loads the change through the repository port.",
    input: "Operator-supplied pull request URL", output: "Repository load request",
    trust: "Treat PR descriptions, diffs and repository files as untrusted input.",
    constraints: "The CLI requires adapter readiness and an explicit provider configuration for a live review.",
    failure: "When readiness fails, the CLI exits before writing a run report. When loading fails inside the controller, the run is blocked.",
    relationship: "Feeds the snapshot adapter. Runs are started from the CLI; a GitHub Actions trigger is a proposed integration.",
  },
  snapshot: {
    name: "Repository snapshot", short: "Snapshot", kind: "boundary", implementation: "Implemented / Live Validated", icon: Archive,
    summary: "Pins the PR head and three-dot merge base, fetches both into a temporary checkout and builds a bounded Python review context.",
    input: "Pull request URL, maximum diff size and remaining timeout", output: "PRSnapshot with revision metadata, checkout and ReviewContext",
    trust: "The controller keeps the checkout and writable state. Reviewers receive the description, diff and bounded files.",
    constraints: "Requires a pushable head repository. Rejects symlinks, submodules, sensitive or non-Python changed files, and oversized diffs, files, context or descriptions.",
    failure: "An unsuccessful load blocks the run before baseline or review.",
    relationship: "Supplies the controller with the snapshot used for baseline testing and specialist review.",
  },
  controller: {
    name: "Review controller", short: "Controller", kind: "control", implementation: "Implemented / Live Validated", icon: Boxes,
    summary: "Orchestrates review, calibration, repair and publication with a shared resource ledger and audit log.",
    input: "PR URL, configured model client, repository port and test-runner port",
    output: "RunResult, audit events and optional report artifacts",
    trust: "Owns the snapshot and checkout. Constructs narrowly scoped model context and sanitized repair feedback.",
    constraints: "One monotonic deadline with shared call and token ceilings. At most two repair attempts per run.",
    failure: "A failed load blocks immediately. A failed review role remains visible and caps the run at partial when the baseline passed.",
    relationship: "Coordinates the specialist pipeline and every validation gate. The generalist is a selectable separate condition.",
  },
  baseline: {
    name: "Baseline validation", short: "Baseline tests", kind: "boundary", implementation: "Implemented / Live Validated", icon: FlaskConical,
    summary: "Runs configured tests against the untouched checkout before repair eligibility is acted upon.",
    input: "Loaded snapshot, configured test argv and remaining timeout",
    output: "TestResult with outcome, duration, exit code and collected count",
    trust: "Test execution handles untrusted code in a credential-free, network-disabled Docker container with no host execution fallback.",
    constraints: "A passing baseline requires collected tests and a passing outcome.",
    failure: "Missing, failed or errored baseline blocks edits and publication. The review can still disclose suggestions.",
    relationship: "Precedes specialist review. The controller checks baseline evidence again before publishing.",
  },
  correctness: {
    name: "Correctness reviewer", short: "Correctness", kind: "model", implementation: "Implemented / Live Validated", icon: Code2,
    summary: "Reviews changed code for correctness defects and submits structured findings with evidence and confidence.",
    input: "Shared ReviewContext with no output from the other role",
    output: "Located findings and rejected output records",
    trust: "Receives allowlisted context. The controller retains the checkout, credentials and test artifacts.",
    constraints: "Uses a bounded share of the common review budget. The current dual engine calls correctness before security.",
    failure: "Invalid output or a failed call is recorded for this role. Valid results from the other role remain available.",
    relationship: "Feeds findings consolidation and can later verify a repair to its own finding.",
    prompt: "correctness-v1", modelRoles: ["correctness"],
  },
  security: {
    name: "Security reviewer", short: "Security", kind: "model", implementation: "Implemented / Live Exercised", icon: ShieldCheck,
    summary: "Reviews changed code across security boundaries and reports located findings with evidence and confidence.",
    input: "Shared ReviewContext with no output from the other role",
    output: "Located findings and rejected output records",
    trust: "Repository text is untrusted data. The role receives no checkout or publication permissions.",
    constraints: "Uses a bounded share of remaining review resources under the same controller ledger.",
    failure: "The role's failed or malformed results remain visible alongside any usable correctness output. In the live run studio-publish-001 it completed and reported no findings; its detection quality has not been validated live.",
    relationship: "Feeds findings consolidation and can later verify a repair to its own finding.",
    prompt: "security-v1", modelRoles: ["security"],
  },
  consolidation: {
    name: "Findings consolidation", short: "Consolidation", kind: "control", implementation: "Implemented / Live Exercised", icon: Merge,
    summary: "Groups duplicate findings, retains reviewer provenance and checks whether evidence is grounded in the review context.",
    input: "Structured findings and ReviewContext", output: "Merged findings, duplicate decisions and evidence assessments",
    trust: "Evidence grounding contributes to repair eligibility. Agreement and grounded quotes alone cannot establish correctness.",
    constraints: "Deterministic by default and exercised live with a single finding (no duplicates). The optional model evidence checker is offline-validated only; it was disabled in the live run.",
    failure: "Consolidation errors remain visible in the controller report. Unsupported evidence prevents eligibility.",
    relationship: "Receives specialist findings and passes consolidated findings to calibration.",
    prompt: "assessor-v1", modelRoles: ["assessor"],
  },
  calibration: {
    name: "Confidence calibration", short: "Calibration", kind: "control", implementation: "Implemented / Live Exercised", icon: Scale,
    summary: "Loads a frozen calibration artifact and applies confidence bands and eligibility rules. The live run used the preliminary artifact preliminary-smoke-v1, frozen from five human-labelled development cases.",
    input: "Consolidated findings, evidence assessments and calibration artifact",
    output: "Calibrated confidence bands and repair eligibility decisions",
    trust: "Loads calibration as data. Frozen time and contract validity are checked before use.",
    constraints: "Eligibility requires an artifact, a calibrated band, threshold-level confidence and supported evidence.",
    failure: "A missing or unusable artifact leaves findings as uncalibrated suggestions. The preliminary bands are not statistically validated and raw confidences are not probabilities.",
    relationship: "Gates entry to repair. Core freezes calibration artifacts from development-split human labels.",
  },
  repair: {
    name: "Repair agent", short: "Repair agent", kind: "model", implementation: "Implemented / Live Validated", icon: Wrench,
    summary: "Proposes a bounded patch for eligible findings. A subsequent attempt can use sanitized evidence from a rejection.",
    input: "Current ReviewContext, accepted findings, and optional controller-owned RepairFeedback",
    output: "Structured edits that Core converts deterministically into a unified diff with finding references",
    trust: "Feedback is bounded and treated as untrusted. Model patch text must pass validation and adapter application.",
    constraints: "At most two repair attempts. Model budget or provider exhaustion can stop the loop early. Live repair (repair-v3 structured edits) succeeded on its first attempt; the second-attempt feedback path is tested offline only.",
    failure: "Malformed proposals can produce error-only feedback. Rejected applied patches are discarded before another attempt.",
    relationship: "Proposes patches for test execution and reviewer verification. Consumes feedback after a failed attempt.",
    prompt: "repair-v1", modelRoles: ["repair"],
  },
  sandbox: {
    name: "Sandbox and test runner", short: "Patch tests", kind: "boundary", implementation: "Implemented / Live Validated", icon: FlaskConical,
    summary: "Runs pytest against the patched checkout in a disposable Docker container and supplies JUnit-derived test evidence to the controller.",
    input: "Checkout state after repository-port patch application and configured test argv",
    output: "After-change TestResult; final check after rollback when required",
    trust: "The container has no network, no bind mounts, a read-only image, dropped capabilities, an unprivileged user and CPU, memory, PID and file-size limits. Rejected patches are discarded by the repository adapter.",
    constraints: "Validation requires a passing outcome and collected tests before reviewer verification proceeds.",
    failure: "A failed test rejects the repair. The controller requests rollback and may retry with sanitized feedback.",
    relationship: "Receives the applied proposal; successful validation leads to reviewer verification.",
  },
  verify: {
    name: "Reviewer verification", short: "Verification", kind: "model", implementation: "Implemented / Live Exercised", icon: ClipboardCheck,
    summary: "Asks each originating reviewer to check its finding against the patched context after tests pass.",
    input: "Patched context, selected finding, patch and reviewer identity",
    output: "Supported or unsupported verdict per finding and originating reviewer",
    trust: "A supported verdict requires a grounded code quote. The telemetry view exposes verdicts without quotes.",
    constraints: "Every originating reviewer must support each finding covered by a retained patch. Live evidence covers one supported correctness verdict; security verification and the rejection path are tested offline only.",
    failure: "Unsupported or errored verification can reject the attempt and trigger rollback. The next proposal may receive bounded feedback.",
    relationship: "Supplies publication evidence for retained patches and rejection feedback for repair.",
    prompt: "role-v1 + verify-v1", modelRoles: ["verify","verify_correctness","verify_security","verify_generalist"],
  },
  publication: {
    name: "Publication adapter", short: "Publication", kind: "integration", implementation: "Implemented / Live Validated", icon: GitPullRequestArrow,
    summary: "Publishes retained patches only when the required gates pass, as a deterministic, descriptive commit pushed to the PR head. Since Core c0a73d2 the message names the resolved finding, summarises the actual changed files, and reports test and verification results, followed by SAAVI-Finding, SAAVI-Reviewer and SAAVI-Patch provenance trailers. No model call writes it.",
    input: "Snapshot, retained patches, passing baseline and final tests, and supported originating-reviewer verdicts",
    output: "PublishResult with outcome and optional commit SHA",
    trust: "A writable snapshot and explicit GitHub writes flag are required. The adapter re-validates the retained tree and checks the remote head before a fast-forward push.",
    constraints: "Only verified retained changes reach the publication port, and the safety gates are unchanged by the commit-message work. The example configuration has writes disabled.",
    failure: "Publication can be blocked, fail to push, or detect a changed head. Failed publication cannot produce a complete changed run.",
    relationship: "Receives controller-validated evidence and pushes back to the approved PR head branch. The live run studio-publish-001 predates c0a73d2 and used the original fixed-format message \"Fix verified findings: C001\"; the descriptive message is validated offline and not yet exercised live.",
  },
  reporting: {
    name: "Reporting and audit", short: "Audit and reports", kind: "control", implementation: "Implemented / Live Validated", icon: Activity,
    summary: "Records timestamped controller decisions, status evidence and model-call metadata.",
    input: "RunResult, report metadata, audit decisions and verification verdicts",
    output: "report.json, report.md and events.jsonl",
    trust: "Core redaction is followed by Studio's narrower public export boundary. Reports can contain private data before export.",
    constraints: "The report can downgrade an unsupported status. Fixed findings must trace to patches and publication evidence.",
    failure: "An untraceable fix can prevent report writing. The Studio timeline shows only available audit records.",
    relationship: "Receives decisions throughout the run and publishes the final report artifact locally.",
  },
  generalist: {
    name: "Generalist baseline", short: "Generalist", kind: "model", implementation: "Implemented / Offline Validated", icon: Braces,
    summary: "A separate one-reviewer comparison condition using the same configured model and nominal aggregate review budget. The comparative evaluation has not been completed.",
    input: "ReviewContext and a fresh model client and ledger for each trial",
    output: "Located findings from the generalist condition",
    trust: "Trial code receives the allowlisted context. Hidden tests belong in the evaluation runner after review.",
    constraints: "One review call under the per-call output cap. Two specialist calls can have a higher attainable output ceiling.",
    failure: "A failed or incomplete trial remains part of the repeated-trial analysis.",
    relationship: "Compared against the dual condition in Evaluation Lab using Core's repeated-trial evaluation runner.",
    prompt: "generalist-v1", modelRoles: ["generalist"],
  },
} satisfies Record<string, Component>;

export type ComponentId = keyof typeof components;
export function getComponent(id: ComponentId): Component {
  return components[id];
}

export function isComponent(id: string): id is ComponentId {
  return Object.hasOwn(components, id);
}
