"use client";

import Link from "next/link";
import { CircleDollarSign, Clock3, FolderGit2, GitPullRequest, Layers3 } from "lucide-react";
import { useStudio } from "@/lib/studio";
import { AnalyticsHeader, EmptyAnalytics, MetricCard, Panel, RunStatus, RunTable } from "./analytics-ui";
import { byRecentRun, coverage, duration, money, number, observedDays, summarize } from "./analytics-data";
import { TrendChart } from "./analytics-charts";

export function RepositoryDetail({ id }: { id: string }) {
  const { dataset } = useStudio();
  const repo = dataset.repositories.find((item) => item.id === id);
  if (!repo) {
    return (
      <div className="analytics-page">
        <AnalyticsHeader section="Studio / Repositories" title="Repository unavailable" description="This repository has no record in the selected source." />
        <EmptyAnalytics title="Repository unavailable" icon={FolderGit2}>
          <Link className="button button-secondary" href="/repositories">Browse repositories</Link>
        </EmptyAnalytics>
      </div>
    );
  }
  const runs = dataset.runs.filter((run) => run.repoId === repo.id);
  const recorded = summarize(runs);
  const latest = [...runs].sort(byRecentRun).find((run) => run.startedAt);
  return (
    <div className="analytics-page">
      <Link href="/repositories" className="analytics-breadcrumb"><FolderGit2 size={14} aria-hidden="true" /> Repositories</Link>
      <AnalyticsHeader section="Repository overview" title={repo.alias} description="Recorded reviews, reported findings, validated repairs, and resource usage.">
        {latest && <div className="analytics-recent"><span>Latest run</span><RunStatus status={latest.status} /></div>}
      </AnalyticsHeader>
      <div className="analytics-kpis">
        <MetricCard name="Total reviews" value={number(runs.length)} detail={`${number(recorded.findings.sum)} reported findings · ${number(recorded.validatedRepairs)} validated repairs`} icon={GitPullRequest} />
        <MetricCard name="Total tokens" value={number(recorded.tokens.sum)} detail={coverage(recorded.tokens)} icon={Layers3} tone="amber" />
        <MetricCard name="Estimated API cost" value={money(recorded.cost.sum)} detail={coverage(recorded.cost)} icon={CircleDollarSign} tone="cyan" />
        <MetricCard name="Average runtime" value={duration(recorded.duration.avg)} detail={coverage(recorded.duration)} icon={Clock3} tone="green" />
      </div>
      <Panel title="Review activity" detail="By recorded start day (UTC)">
        <TrendChart days={observedDays(runs)} metric="runs" />
      </Panel>
      <Panel title="Review history" detail="Approved pull request numbers appear when present in the exported record.">
        <RunTable runs={runs} repositories={[repo]} singleRepository />
      </Panel>
    </div>
  );
}
