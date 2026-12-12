import {
  Activity, Archive, Boxes, ClipboardCheck, FlaskConical, Gauge, GitPullRequest,
  GitPullRequestArrow, Merge, ScanSearch, Wrench,
} from "lucide-react";
import type { ComponentKind } from "@/components/architecture-model";

/** Final SAAVI architecture: one combined generalist reviewer and a separate repair agent. */
export type FinalComponent = {
  name: string;
  short: string;
  kind: ComponentKind;
  icon: typeof Activity;
  summary: string;
  input: string;
  output: string;
  trust: string;
  constraints: string;
  failure: string;
  relationship: string;
  prompt?: string;
};

export const finalComponents = {
  github: {
    name: "GitHub pull request", short: "Pull request", kind: "integration", icon: GitPullRequest,
    summary: "review-pr takes an open, unmerged github.com pull request URL and loads it through the GitHub repository adapter.",
    input: "Operator-supplied pull request URL and config v1 with reviewer_mode \"combined_generalist\"",
    output: "Repository load request",
    trust: "PR descriptions, diffs and repository files are untrusted input.",
    constraints: "The CLI checks adapter readiness, an explicit provider and the API key before a live run.",
    failure: "Failed readiness exits before any report is written.",
    relationship: "Feeds the snapshot and guard stage.",
  },
  snapshot: {
    name: "Snapshot and injection guard", short: "Snapshot + guard", kind: "boundary", icon: Archive,
    summary: "Pins the PR head and merge base into a temporary checkout, builds a bounded Python review context, and runs the prompt-injection guard over every repository surface.",
    input: "Pull request URL, diff-size limit and remaining time",
    output: "PRSnapshot with pinned revisions and a guarded ReviewContext",
    trust: "Reviewers receive only the description, diff and bounded files. The controller keeps the checkout and write access.",
    constraints: "Rejects symlinks, submodules, sensitive or non-Python changes and oversized inputs. Guard v2 blocked 100/100 scripted attacks.",
    failure: "A failed load or a detected injection blocks the run before review.",
    relationship: "Supplies the controller with the context used for baseline tests and review.",
  },
  controller: {
    name: "Review controller", short: "Controller", kind: "control", icon: Boxes,
    summary: "Orchestrates the two agents with one shared budget ledger, deadline and audit log. Tests, verification and publication stay outside the models.",
    input: "PR URL, model client, repository port and test-runner port",
    output: "RunResult, audit events and report artifacts",
    trust: "Builds narrowly scoped model context and sanitized repair feedback.",
    constraints: "Shared call, token and time ceilings; at most two repair attempts per run.",
    failure: "Any failed stage is recorded and caps the run status at partial or blocked.",
    relationship: "Coordinates every stage and gate in the pipeline.",
  },
  baseline: {
    name: "Baseline validation", short: "Baseline tests", kind: "boundary", icon: FlaskConical,
    summary: "Runs the configured tests on the untouched checkout before any repair.",
    input: "Pinned checkout and configured pytest argv",
    output: "TestResult with outcome and collected count",
    trust: "Runs in a credential-free, network-disabled Docker container.",
    constraints: "A pass requires collected tests and a passing outcome.",
    failure: "A failing baseline blocks edits and publication; findings are still disclosed as suggestions.",
    relationship: "Gates the repair loop and is re-checked before publication.",
  },
  reviewer: {
    name: "Combined generalist reviewer", short: "Combined reviewer", kind: "model", icon: ScanSearch,
    summary: "Agent 1. One reviewer applies correctness, security and style instructions in a single pass, frozen at commit 0095c6c. Approval or CI claims in a PR are checked against the stated requirement and concrete behavior.",
    input: "Guarded ReviewContext",
    output: "Findings with a stable ID, file and line, severity, evidence, explanation, suggested fix and raw confidence",
    trust: "Repository text is treated as data. The reviewer has no checkout, credentials or write access.",
    constraints: "One review call under the shared ledger. Kept the specialists' 6/15 development repairs with about 64% fewer reviewer tokens.",
    failure: "Invalid output is rejected and recorded; a failed review call marks the role failed.",
    relationship: "Feeds consolidation, and later verifies repairs to its own findings.",
    prompt: "combined-generalist-c9-s5-y2-v3",
  },
  consolidation: {
    name: "Findings consolidation", short: "Consolidation", kind: "control", icon: Merge,
    summary: "Merges duplicate findings and checks that each finding's evidence is grounded in the review context.",
    input: "Reviewer findings and ReviewContext",
    output: "Consolidated findings and evidence assessments",
    trust: "Grounded evidence is required for repair; a quote alone does not establish correctness.",
    constraints: "Deterministic by default.",
    failure: "Consolidation errors are reported; unsupported evidence makes a finding ineligible.",
    relationship: "Passes findings and evidence assessments to the repair gate.",
  },
  gate: {
    name: "Raw-confidence repair gate", short: "Repair gate", kind: "control", icon: Gauge,
    summary: "Replaces calibration. A finding is eligible for repair when its raw confidence is above 0.25 (the clean-review bound) and its evidence is supported.",
    input: "Consolidated findings and evidence assessments",
    output: "Eligible / ineligible decision per finding, with the reason",
    trust: "Confidence is used as a threshold only, not as a probability.",
    constraints: "repair_min_confidence defaults to 0.25. No calibration artifact or confidence bands.",
    failure: "Ineligible findings stay in the report and the commit's review summary as unrepaired.",
    relationship: "Admits findings to the repair agent.",
  },
  repair: {
    name: "Repair agent", short: "Repair agent", kind: "model", icon: Wrench,
    summary: "Agent 2. Starts from the finalized findings in its own session and returns structured edits; the controller builds the patch deterministically and Git decides whether it applies.",
    input: "Current context, eligible findings and optional sanitized feedback",
    output: "Structured edits that trace to finding IDs",
    trust: "Feedback is bounded and untrusted. Edits must pass validation and Git application.",
    constraints: "At most two attempts; budget exhaustion stops the loop.",
    failure: "Invalid or rejected proposals produce stage-aware feedback for the next attempt.",
    relationship: "Its patches go to sandbox tests and then reviewer verification.",
    prompt: "repair-v3",
  },
  sandbox: {
    name: "Sandbox tests", short: "Patch tests", kind: "boundary", icon: FlaskConical,
    summary: "Runs pytest on the patched checkout in a disposable Docker container.",
    input: "Patched checkout and test argv",
    output: "After-change TestResult",
    trust: "No network, no mounts, read-only image, dropped capabilities, unprivileged user and resource limits.",
    constraints: "Requires passing tests before verification.",
    failure: "A failing test rolls the patch back and may trigger a retry with feedback.",
    relationship: "Passing patches move to reviewer verification.",
  },
  verify: {
    name: "Reviewer verification", short: "Verification", kind: "model", icon: ClipboardCheck,
    summary: "The combined reviewer checks its own finding against the patched code after tests pass.",
    input: "Patched context, finding and patch",
    output: "Supported or unsupported verdict",
    trust: "A supported verdict needs a grounded code quote.",
    constraints: "Every finding covered by a retained patch needs a supported verdict.",
    failure: "An unsupported verdict rolls the patch back and returns feedback to the repair agent.",
    relationship: "Supplies the evidence that publication requires.",
    prompt: "combined-generalist-v3 + verify-v1",
  },
  publication: {
    name: "Publication adapter", short: "Publication", kind: "integration", icon: GitPullRequestArrow,
    summary: "Pushes the verified repair to the PR head as a deterministic commit. The message lists resolved findings, a review summary of every finding (severity counts and those left unrepaired), changed files, added regression tests, test counts and SAAVI trailers.",
    input: "Retained patches, passing baseline and final tests, supported verdicts and all review findings",
    output: "PublishResult with outcome and commit SHA",
    trust: "Requires github_writes and a writable snapshot; checks the remote head is unchanged and never force-pushes.",
    constraints: "Only verified retained changes reach publication. No model writes the commit message.",
    failure: "Publication can be blocked, fail to push or detect a changed head; the run cannot then complete.",
    relationship: "Pushes to the approved PR head branch.",
  },
  reporting: {
    name: "Reporting and Studio", short: "Audit + Studio", kind: "control", icon: Activity,
    summary: "Records every controller decision and model call, then exports a sanitized run that Studio imports as \"Combined generalist (final)\".",
    input: "RunResult, audit events and verification verdicts",
    output: "report.json, report.md, events.jsonl and the Studio export",
    trust: "Studio's export keeps only structured statuses, counts and approved identifiers.",
    constraints: "Fixed findings must trace to patches and publication evidence.",
    failure: "An untraceable fix prevents the report from being written.",
    relationship: "Receives events throughout the run.",
  },
} satisfies Record<string, FinalComponent>;

export type FinalComponentId = keyof typeof finalComponents;
