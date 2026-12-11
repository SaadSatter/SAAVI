import Link from "next/link";
import type { ReactNode } from "react";

/** Minimal Markdown renderer for the bundled SAAVI final reports: headings, paragraphs,
 *  ordered/unordered lists, GFM tables, bold, inline code and links. No raw HTML is emitted. */

export type LinkResolver = (href: string) => { href: string; internal: boolean } | null;

function inline(text: string, resolve: LinkResolver, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))/g;
  let last = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[2]) out.push(<strong key={k}>{inline(m[2], resolve, k)}</strong>);
    else if (m[4]) out.push(<code key={k}>{m[4]}</code>);
    else {
      const target = resolve(m[7]);
      const label = inline(m[6], resolve, k);
      if (!target) out.push(<span key={k} className="md-unlinked" title="Source file in the private SAAVI repository">{label}</span>);
      else if (target.internal) out.push(<Link key={k} href={target.href}>{label}</Link>);
      else out.push(<a key={k} href={target.href} target="_blank" rel="noreferrer">{label}</a>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());

export function Markdown({ source, resolve }: { source: string; resolve: LinkResolver }) {
  const lines = source.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const k = `b${i}`;
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length, body = inline(h[2], resolve, k);
      blocks.push(level === 1 ? <h2 key={k}>{body}</h2> : level === 2 ? <h3 key={k}>{body}</h3> : <h4 key={k}>{body}</h4>);
      i++; continue;
    }
    if (line.trim().startsWith("|") && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] ?? "")) {
      const head = cells(line), align = cells(lines[i + 1]).map(c => c.endsWith(":") ? "right" as const : undefined);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]));
      blocks.push(<div key={k} className="table-scroll md-table"><table className="studio-table">
        <thead><tr>{head.map((c, j) => <th key={j} style={{ textAlign: align[j] }}>{inline(c, resolve, `${k}h${j}`)}</th>)}</tr></thead>
        <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} style={{ textAlign: align[j] }}>{inline(c, resolve, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody>
      </table></div>);
      continue;
    }
    const list = /^(\s*)([-*]|\d+\.)\s+/.exec(line);
    if (list) {
      const ordered = /\d/.test(list[2]);
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const m = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (m) items.push(m[2]); else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      const lis = items.map((t, j) => <li key={j}>{inline(t, resolve, `${k}l${j}`)}</li>);
      blocks.push(ordered ? <ol key={k}>{lis}</ol> : <ul key={k}>{lis}</ul>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i])) para.push(lines[i++].trim());
    blocks.push(<p key={k}>{inline(para.join(" "), resolve, k)}</p>);
  }
  return <div className="md">{blocks}</div>;
}
