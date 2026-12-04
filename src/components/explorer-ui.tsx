import type { ReactNode } from "react";
import { Database } from "lucide-react";
import "@/app/architecture/explorers.css";

export function ExplorerHeader({ eyebrow, title, description, children }: {
  eyebrow: string; title: string; description: string; children?: ReactNode;
}) {
  return <header className="page-header ex-header">
    <div><p className="eyebrow">{eyebrow}</p><h1 className="page-title">{title}</h1><p className="page-description">{description}</p></div>
    {children && <div className="ex-header-controls">{children}</div>}
  </header>;
}

export function EmptyExplorer({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel empty-state ex-empty"><Database size={20} aria-hidden />
    <h2>{title}</h2><div>{children}</div>
  </section>;
}

export const statusLabels: Record<string, string> = {
  ok:"Recorded", complete:"Complete", partial:"Partial", failed:"Failed", blocked:"Blocked",
  budget_exhausted:"Budget exhausted", head_changed:"Head changed", push_failed:"Push failed",
  no_changes:"No changes", provider_error:"Provider error", input_error:"Input error",
  malformed_response:"Malformed response", validated:"Validated", proposal_failed:"Proposal failed",
};

export function Status({ value }: { value: string }) {
  const positive = ["ok","passed","complete","supported","eligible","pushed","validated"].includes(value);
  const negative = ["failed","error","timeout","rejected","unsupported","push_failed","deadline","exceeded","proposal_failed","budget_exhausted","provider_error","malformed","malformed_response"].includes(value);
  const warning = ["blocked","partial","head_changed","missing","unavailable"].includes(value);
  const tone = positive ? "good" : negative ? "bad" : warning ? "warn" : "neutral";
  return <span className={`ex-status ex-status--${tone}`}><span aria-hidden />{statusLabels[value] ?? value.replaceAll("_"," ")}</span>;
}

export const integer = new Intl.NumberFormat("en-US");
export function countLabel(value: number | undefined) {
  return value === undefined ? "Unknown" : integer.format(value);
}

export function durationLabel(ms: number | undefined) {
  if (ms === undefined) return "Unknown";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)}m ${Math.floor(ms / 1000) % 60}s`;
}

export function dollars(value: number | undefined) {
  return value === undefined ? "Unknown" : `$${value.toFixed(4)}`;
}

export function utc(iso: string | undefined) {
  if (!iso) return "Unknown";
  const utcStamp = new Date(iso).toISOString();
  return `${utcStamp.slice(0, 10)} · ${utcStamp.slice(11, 19)} UTC`;
}
