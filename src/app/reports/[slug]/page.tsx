import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { Markdown } from "@/lib/markdown";
import { readReport, reports, resolveReportLink } from "@/lib/reports";
import "../reports.css";

export const dynamicParams = false;
export function generateStaticParams() {
  return reports.map(r => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${reports.find(r => r.slug === slug)?.label ?? "Report"} · Reports` };
}

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const report = reports.find(r => r.slug === slug);
  if (!report) notFound();
  return <div className="report-page">
    <header className="page-header">
      <div>
        <div className="eyebrow"><FileText size={15} /> FINAL REPORTS</div>
        <h1 className="page-title">Reports</h1>
        <p className="page-description">SAAVI final deliverables for the combined generalist reviewer and repair agent. Held-out runs cover 25 cases on Luna and Terra with five trials per case.</p>
      </div>
    </header>
    <nav className="report-tabs" aria-label="Reports">
      {reports.map(r => <Link key={r.slug} href={`/reports/${r.slug}`} aria-current={r.slug === slug ? "page" : undefined}
        className={r.slug === slug ? "report-tab active" : "report-tab"} title={r.summary}>{r.label}</Link>)}
    </nav>
    <article className="panel report-body">
      <Markdown source={readReport(report)} resolve={resolveReportLink} />
    </article>
  </div>;
}
