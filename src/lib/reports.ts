import { readFileSync } from "node:fs";
import path from "node:path";

/** The SAAVI final reports, bundled from the Core repository's final-reports folder. */
export const reports = [
  { slug: "overview", file: "README.md", label: "Overview", summary: "Index of the final deliverables." },
  { slug: "final-project", file: "FINAL_PROJECT.md", label: "Final project", summary: "Metrics, baseline and architecture decisions." },
  { slug: "specification", file: "SPEC.md", label: "Specification", summary: "Final two-agent architecture and acceptance criteria." },
  { slug: "eval-harness", file: "EVAL_HARNESS.md", label: "Eval harness", summary: "Evaluation harness rubric, in grading order." },
  { slug: "security", file: "SECURITY.md", label: "Security", summary: "Red-team comparison, security-rule ablation and cases." },
  { slug: "assessment", file: "HONEST_ASSESSMENT.md", label: "Honest assessment", summary: "What worked, what did not, next steps." },
] as const;

export type Report = (typeof reports)[number];

export function readReport(report: Report): string {
  return readFileSync(path.join(process.cwd(), "src/content/reports", report.file), "utf8");
}

/** Report-to-report links become Studio tabs; web links stay; repository-relative links to
 *  source files are rendered as plain text (they live in a private repository). */
export function resolveReportLink(href: string) {
  if (/^https?:\/\//.test(href)) return { href, internal: false };
  const [file, hash] = href.split("#");
  const hit = reports.find(r => r.file === file);
  return hit ? { href: `/reports/${hit.slug}${hash ? `#${hash}` : ""}`, internal: true } : null;
}
