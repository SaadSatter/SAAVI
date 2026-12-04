import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, Database, GitPullRequest, Info } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Repository, Run } from "@/lib/schema";
import { runCost, runTokens, validatedRepairs } from "@/lib/metrics";
import { byRecentRun, dateLabel, duration, money, number, statuses } from "./analytics-data";
import "./analytics.css";

export function AnalyticsHeader({ section, title, description, children }: {
  section: string; title: string; description: string; children?: ReactNode;
}) {
  return (
    <header className="analytics-header">
      <div>
        <div className="analytics-kicker">{section}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="analytics-filters">{children}</div>}
    </header>
  );
}

export function MetricCard({ name, value, detail, icon: Icon, tone = "violet" }: {
  name: string; value: string; detail: string; icon: LucideIcon; tone?: "violet" | "cyan" | "green" | "amber";
}) {
  return (
    <article className="analytics-metric">
      <div className="analytics-metric-head">
        <span>{name}</span>
        <span className={`analytics-metric-icon ${tone}`}><Icon aria-hidden="true" size={16} /></span>
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

export function Panel({ title, detail, children, action, className = "" }: {
  title: string; detail?: string; children: ReactNode; action?: ReactNode; className?: string;
}) {
  return (
    <section className={`analytics-panel ${className}`}>
      <header className="analytics-panel-head">
        <div>
          <h2>{title}</h2>
          {detail && <p>{detail}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function MissingData({ children }: { children: ReactNode }) {
  return <p className="analytics-missing"><Info size={15} aria-hidden="true" />{children}</p>;
}

export function EmptyAnalytics({ title, children, icon: Icon = Database }: {
  title: string; children: ReactNode; icon?: LucideIcon;
}) {
  return (
    <div className="analytics-empty">
      <span className="analytics-empty-icon"><Icon aria-hidden="true" size={23} /></span>
      <h2>{title}</h2>
      <div>{children}</div>
    </div>
  );
}

export function RunStatus({ status }: { status: Run["status"] }) {
  const item = statuses.find((entry) => entry.id === status);
  return <span className={`analytics-status ${status}`}><i aria-hidden="true" />{item?.label ?? status}</span>;
}

export function RunTable({ runs, repositories, singleRepository = false }: {
  runs: Run[]; repositories: Repository[]; singleRepository?: boolean;
}) {
  if (!runs.length) return <MissingData>No recorded runs for this selection.</MissingData>;
  const repoById = new Map(repositories.map((repo) => [repo.id, repo.alias]));
  return (
    <div className="analytics-table-scroll" tabIndex={0} role="region" aria-label="Run history table">
      <table className="analytics-table">
        <thead>
          <tr>
            <th scope="col">Run</th>
            {!singleRepository && <th scope="col">Repository</th>}
            <th scope="col">Status</th><th scope="col">Started (UTC)</th>
            <th scope="col">Findings</th><th scope="col">Validated repairs</th>
            <th scope="col">Tokens</th><th scope="col">Est. cost</th><th scope="col">Duration</th>
          </tr>
        </thead>
        <tbody>
          {[...runs].sort(byRecentRun).map((run) => (
            <tr key={run.id}>
              <th scope="row">
                <Link href={`/runs/${run.id}`} className="analytics-inline-link">
                  <span className="analytics-clip-id" title={run.id}>{run.id}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </Link>
                {run.pr !== undefined && <small><GitPullRequest size={12} aria-hidden="true" /> PR #{run.pr}</small>}
              </th>
              {!singleRepository && <td><Link className="analytics-table-link" href={`/repositories/${run.repoId}`}>{repoById.get(run.repoId) ?? "Unknown"}</Link></td>}
              <td><RunStatus status={run.status} /></td>
              <td>{dateLabel(run.startedAt)}</td>
              <td>{number(run.findings?.length)}</td>
              <td>{number(validatedRepairs(run))}</td>
              <td>{number(runTokens(run))}</td>
              <td>{money(runCost(run))}</td>
              <td>{duration(run.durationMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Filter({ label, value, onChange, children, date = false }: {
  label: string; value: string; onChange: (value: string) => void; children: ReactNode; date?: boolean;
}) {
  return (
    <label className="analytics-filter">
      <span>{label}</span>
      <span className="analytics-select-wrap">
        {date ? <CalendarDays size={15} aria-hidden="true" /> : <Activity size={15} aria-hidden="true" />}
        <select value={value} onChange={(event) => onChange(event.target.value)}>{children}</select>
      </span>
    </label>
  );
}
