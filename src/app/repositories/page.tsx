"use client";

import Link from "next/link";
import { Code2, FolderGit2, GitPullRequest, Search } from "lucide-react";
import { useState } from "react";
import { useStudio } from "@/lib/studio";
import { byRecentRun, coverage, duration, money, number, summarize } from "@/components/analytics-data";
import { AnalyticsHeader, EmptyAnalytics, RunStatus } from "@/components/analytics-ui";

export default function RepositoriesPage() {
  const { dataset } = useStudio();
  const [query, setQuery] = useState("");
  const repositories = dataset.repositories
    .filter(({ alias }) => alias.toLowerCase().includes(query.trim().toLowerCase()))
    .map((repo) => ({ ...repo, runs: dataset.runs.filter((run) => run.repoId === repo.id) }))
    .sort((a, b) => b.runs.length - a.runs.length || a.alias.localeCompare(b.alias));
  return (
    <div className="analytics-page">
      <AnalyticsHeader section="Studio / Repositories" title="Repositories" description="Review history and resource usage for each repository in the selected source.">
        <label className="analytics-filter">
          <span>Find a repository</span>
          <div className="analytics-select-wrap">
            <Search size={15} aria-hidden="true" />
            <input type="search" placeholder="Search by name" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </label>
      </AnalyticsHeader>
      {repositories.length ? (
        <div className="analytics-repositories">
          {repositories.map((repo) => {
            const recorded = summarize(repo.runs);
            const sorted = [...repo.runs].sort(byRecentRun);
            const latest = sorted.find((run) => run.startedAt);
            return (
              <article className="analytics-panel analytics-repository" key={repo.id}>
                <header className="analytics-repo-head">
                  <div className="analytics-repo-icon"><FolderGit2 size={20} aria-hidden="true" /></div>
                  <div>
                    <h2><Link href={`/repositories/${repo.id}`}>{repo.alias}</Link></h2>
                    <div className="analytics-repo-latest">
                      {latest ? <><span>Latest</span> <RunStatus status={latest.status} /></> : <span>No dated runs</span>}
                    </div>
                  </div>
                </header>
                <dl className="analytics-repo-metrics">
                  <div><dt>Reviews</dt><dd>{number(repo.runs.length)}</dd></div>
                  <div><dt title={coverage(recorded.findings)}>Findings</dt><dd>{number(recorded.findings.sum)}</dd></div>
                  <div><dt>Validated repairs</dt><dd>{number(recorded.validatedRepairs)}</dd></div>
                  <div><dt title={coverage(recorded.tokens)}>Total tokens</dt><dd>{number(recorded.tokens.sum)}</dd></div>
                  <div><dt title={coverage(recorded.cost)}>Est. API cost</dt><dd>{money(recorded.cost.sum)}</dd></div>
                  <div><dt title={coverage(recorded.duration)}>Avg. runtime</dt><dd>{duration(recorded.duration.avg)}</dd></div>
                </dl>
                <footer>
                  <Link className="button button-secondary" href={`/repositories/${repo.id}`}>View history</Link>
                  {latest?.pr !== undefined && <span><GitPullRequest size={13} aria-hidden="true" /> PR #{latest.pr}</span>}
                </footer>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyAnalytics title={query ? "No matching repositories" : "No repositories recorded"} icon={Code2}>
          <p>{query ? "Try another repository name." : "Select a different data source or import a sanitized telemetry export."}</p>
        </EmptyAnalytics>
      )}
    </div>
  );
}
