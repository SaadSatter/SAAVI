"use client";

import {
  Activity, ChevronDown, FileText, FlaskConical, FolderGit2, GitBranch, House,
  Layers3, Menu, Network, ScrollText, Sparkles, Upload, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import type { Source } from "@/lib/schema";
import { useStudio } from "@/lib/studio";

const surfaces = [
  { label: "Overview", href: "/dashboard", icon: Activity },
  { label: "Repositories", href: "/repositories", icon: FolderGit2 },
  { label: "Runs", href: "/runs", icon: GitBranch },
  { label: "Agents", href: "/agents", icon: Layers3 },
  { label: "Final Architecture", href: "/final-architecture", icon: Sparkles },
  { label: "Architecture", href: "/architecture", icon: Network },
  { label: "Evaluation Lab", href: "/evaluation", icon: FlaskConical },
  { label: "Reports", href: "/reports", icon: ScrollText },
  { label: "Documentation", href: "/docs", icon: FileText },
];

const sourceNames: Record<Source, string> = {
  demo: "Demonstration",
  offline: "Imported offline",
  production: "Imported production",
  benchmark: "Imported benchmarks",
};

function Brand() {
  return (
    <Link href="/" className="brand" aria-label="SAAVI Studio home">
      <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
      <span>SAAVI <span className="brand-studio">Studio</span></span>
    </Link>
  );
}

function ImportControl() {
  const { importJson } = useStudio();
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ error: boolean; message: string }>();

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPending(true);
    setFeedback(undefined);
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a JSON file smaller than 2 MiB.");
      const result = await importJson(await file.text());
      setFeedback({
        error: false,
        message: `${result.added} added · ${result.duplicates} already imported`,
      });
    } catch (error) {
      setFeedback({ error: true, message: error instanceof Error ? error.message : "Import failed." });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button className="button button-quiet shell-import" onClick={() => { setFeedback(undefined); dialog.current?.showModal(); }}>
        <Upload size={15} aria-hidden="true" /><span>Import JSON</span>
      </button>
      <dialog className="import-dialog" ref={dialog} aria-labelledby="import-title">
        <div className="import-dialog-heading">
          <h2 id="import-title">Import telemetry</h2>
          <form method="dialog"><button className="button button-quiet icon-button" aria-label="Close import dialogue"><X size={18} /></button></form>
        </div>
        <p>Choose an approved <code>studio.telemetry.v1</code> export. The browser stores it on this device.</p>
        <p>Use the <Link href="/docs#telemetry" onClick={() => dialog.current?.close()}>local import command</Link> to transform raw SAAVI reports.</p>
        <input ref={input} type="file" accept=".json,application/json" onChange={handleFile} hidden />
        <button className="button button-primary" disabled={pending} onClick={() => input.current?.click()}><Upload size={16} />{pending ? "Validating…" : "Choose JSON file"}</button>
        {feedback && <p className={feedback.error ? "import-error" : "import-success"} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
      </dialog>
    </>
  );
}

function LandingShell({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="marketing-top">
        <div className="marketing-container marketing-bar">
          <Brand />
          <nav aria-label="Product" className="marketing-nav">
            <Link href="/final-architecture">Final architecture</Link>
            <Link href="/architecture">Architecture</Link>
            <Link href="/evaluation">Evaluation</Link>
            <Link href="/reports">Reports</Link>
            <Link href="/docs">Docs</Link>
          </nav>
          <Link className="button button-secondary" href="/dashboard"><Activity size={15} />Open Studio</Link>
        </div>
      </header>
      <main id="main-content">{children}</main>
      <footer className="marketing-footer">
        <div className="marketing-container marketing-footer-inner">
          <Brand />
          <nav aria-label="Footer" className="marketing-nav">
            <Link href="/architecture">Architecture</Link>
            <Link href="/evaluation">Evaluation</Link>
            <Link href="/docs">Documentation</Link>
          </nav>
          <span>Review with evidence.</span>
        </div>
      </footer>
    </>
  );
}

export function StudioShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { source, setSource, storageError, clearImports } = useStudio();
  const [menu, setMenu] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState("");

  const current = surfaces.find(item => pathname === item.href || pathname.startsWith(item.href + "/"));
  const isMenuOpen = menu === pathname;
  if (pathname === "/") return <><a className="skip-link" href="#main-content">Skip to content</a><LandingShell>{children}</LandingShell></>;

  return (
    <div className="studio-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="studio-top">
        <div className="studio-top-left">
          <button aria-controls="studio-navigation" aria-expanded={isMenuOpen} aria-label={isMenuOpen ? "Close navigation" : "Open navigation"}
            className="button button-quiet mobile-menu icon-button" onClick={() => setMenu(isMenuOpen ? null : pathname)}>
            {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <Brand />
          <span className="studio-breadcrumb" aria-hidden="true"><span>/</span>{current?.label ?? "Studio"}</span>
        </div>
        <div className="studio-top-right">
          <label className="studio-selector">
            <span className="sr-only">Dataset</span>
            <select value={source} onChange={event => {
              setSourceError("");
              try {
                setSource(event.target.value as Source);
              } catch (error) {
                setSourceError(error instanceof Error ? error.message : "Could not change the dataset.");
              }
            }}>
              {Object.entries(sourceNames).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" size={13} />
          </label>
          <ImportControl />
        </div>
      </header>
      <aside className={`studio-side${isMenuOpen ? " is-open" : ""}`}>
        <nav id="studio-navigation" aria-label="Studio">
          <div className="studio-side-label">Workspace</div>
          {surfaces.map(({ label, href, icon: Icon }, index) => (
            <div key={href}>
              {index === 4 && <div className="studio-side-label studio-side-separator">Reference</div>}
              <Link href={href} aria-current={current?.href === href ? "page" : undefined} onClick={() => setMenu(null)}>
                <Icon size={17} strokeWidth={1.7} aria-hidden="true" />{label}
              </Link>
            </div>
          ))}
          <Link href="/" className="studio-side-home"><House size={16} aria-hidden="true" />Product home</Link>
        </nav>
        <div className="studio-side-footer">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
          <div><strong>SAAVI Studio</strong><small>Telemetry workspace</small></div>
        </div>
      </aside>
      <div className="studio-content">
        <div className={`studio-source studio-source-${source}`}>
          <span className="source-dot" aria-hidden="true" />
          <strong>{source === "demo" ? "Demonstration data" : sourceNames[source]}</strong>
          <span>{source === "demo" ? "Synthetic runs, benchmarks, and illustrative costs" : "Approved records from a local import"}</span>
        </div>
        {storageError && <p className="studio-source-error" role="alert">
          Browser-imported telemetry is invalid or conflicts with bundled records, so only bundled data is shown.{" "}
          <button type="button" className="button button-quiet" onClick={clearImports}>Clear browser imports</button>
        </p>}
        {sourceError && <p className="studio-source-error" role="alert">{sourceError}</p>}
        <main className="studio-main" id="main-content">{children}</main>
      </div>
    </div>
  );
}
