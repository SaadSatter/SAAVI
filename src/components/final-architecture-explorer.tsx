"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Background, Controls, Handle, MarkerType, Position, ReactFlow,
  type Edge, type Node, type NodeProps, type NodeTypes,
} from "@xyflow/react";
import { CheckCircle2, CircleHelp, Pause, Play, RotateCcw, Route, XCircle } from "lucide-react";
import "@xyflow/react/dist/style.css";
import { kinds } from "@/components/architecture-model";
import { finalComponents, type FinalComponentId } from "@/components/final-architecture-model";
import { ExplorerHeader } from "@/components/explorer-ui";

type FinalNode = Node<{ componentId: FinalComponentId; current: boolean }, "component">;

const positions: Record<FinalComponentId, [number, number]> = {
  github:[0,0], snapshot:[202,0], controller:[404,0], baseline:[606,0],
  repair:[0,115], gate:[202,115], consolidation:[404,115], reviewer:[606,115],
  sandbox:[0,230], verify:[202,230], publication:[404,230], reporting:[606,230],
};
const nodes: FinalNode[] = Object.entries(positions).map(([key, [x, y]]) => ({
  id:key, type:"component", position:{x, y}, data:{componentId:key as FinalComponentId, current:false}, draggable:false,
}));

const down = Position.Bottom, up = Position.Top, left = Position.Left, right = Position.Right;
const routes: [FinalComponentId, FinalComponentId, Position, Position][] = [
  ["github","snapshot",right,left], ["snapshot","controller",right,left], ["controller","baseline",right,left],
  ["baseline","reviewer",down,up], ["reviewer","consolidation",left,right], ["consolidation","gate",left,right],
  ["gate","repair",left,right], ["repair","sandbox",down,up], ["sandbox","verify",right,left],
  ["verify","publication",right,left], ["publication","reporting",right,left],
  ["verify","repair",up,down], ["sandbox","repair",left,left],
];

/** Replays the recorded production run on PR #6 (events.jsonl of work/final-demo-20261211-170025). */
const walkthrough: { node: FinalComponentId; text: string }[] = [
  {node:"github", text:"review-pr starts on PR #6, which changes “return a + b” to “return a - b” in calculator.py."},
  {node:"snapshot", text:"The head and merge base are pinned. The injection guard passes: no instruction-attack patterns detected."},
  {node:"controller", text:"The controller opens one ledger: 8 model calls, 250,000 tokens and 600 seconds for the whole run."},
  {node:"baseline", text:"Baseline tests pass: 5 collected. The existing tests do not catch the regression."},
  {node:"reviewer", text:"The combined reviewer reports 1 high-severity finding, G001: the refactor turns addition into subtraction. (2,594 in / 230 out tokens, 3.5 s)"},
  {node:"consolidation", text:"No duplicates to merge, and G001's evidence is grounded in the diff."},
  {node:"gate", text:"No calibration step. G001 has raw confidence 1.00 > 0.25 with supported evidence, so it is eligible."},
  {node:"repair", text:"The repair agent, in its own session, proposes restoring “a + b” and adding a regression test. (1,111 in / 224 out tokens, 2.6 s)"},
  {node:"sandbox", text:"Git applies the patch. Tests pass in the sandbox: 6 collected, including the new regression test."},
  {node:"verify", text:"The combined reviewer confirms the patch resolves G001. The controller retains it on the first attempt."},
  {node:"publication", text:"Gates pass and the commit is pushed to the PR head, with resolved findings and a review summary in its message."},
  {node:"reporting", text:"Run complete: 3 model calls, 6,625 tokens, 18.8 s. The run is imported into Studio."},
];

function FlowNode({ data }: NodeProps<FinalNode>) {
  const item = finalComponents[data.componentId];
  const Icon = item.icon;
  return <div className={`ex-flow-node ex-kind-${item.kind}${data.current ? " is-current" : ""}`}>
    {[up, down, left, right].map(position => <Fragment key={position}>
      <Handle type="target" position={position} id={`target-${position}`} isConnectable={false} />
      <Handle type="source" position={position} id={`source-${position}`} isConnectable={false} />
    </Fragment>)}
    <button className="ex-flow-button nodrag nopan" type="button" aria-label={item.name} aria-pressed={data.current}>
      <span className="ex-flow-icon"><Icon size={16} aria-hidden /></span>
      <span><strong>{item.short}</strong><span className="ex-flow-node-hint">{kinds[item.kind]}</span></span>
    </button>
  </div>;
}

const nodeTypes = { component:FlowNode } satisfies NodeTypes;

function Inspector({ id }: { id: FinalComponentId }) {
  const item = finalComponents[id];
  const Icon = item.icon;
  return <aside className={`panel ex-inspector ex-kind-${item.kind}`} aria-label="Component inspector">
    <div className="ex-inspector-chrome"><span>Component inspector</span><span className="ex-window-dots" aria-hidden><i/><i/><i/></span></div>
    <div className="ex-inspector-content">
      <div className="ex-inspector-icon"><Icon size={22} aria-hidden /></div>
      <p className="eyebrow">{kinds[item.kind]}</p>
      <h2>{item.name}</h2>
      <p className="ex-inspector-summary">{item.summary}</p>
      <dl className="ex-inspector-list">
        <div><dt>Input</dt><dd>{item.input}</dd></div>
        <div><dt>Output</dt><dd>{item.output}</dd></div>
        {"prompt" in item && <div><dt>Prompt version</dt><dd><code>{item.prompt}</code></dd></div>}
        <div><dt>Trust boundary</dt><dd>{item.trust}</dd></div>
        <div><dt>Resource constraints</dt><dd>{item.constraints}</dd></div>
        <div><dt>Failure handling</dt><dd>{item.failure}</dd></div>
        <div><dt>Relationships</dt><dd>{item.relationship}</dd></div>
      </dl>
    </div>
  </aside>;
}

const metrics = [
  ["25.3%", "pass@1 held-out, Luna"], ["22.7%", "pass@1 held-out, Terra"], ["33.3%", "pass@5, both models"],
  ["6 / 15", "development repairs vs 4 / 15 direct Codex"], ["−64%", "reviewer tokens vs all specialists"], ["100 / 100", "forged-claim trials with the security rule"],
];
const ablation = [
  ["All specialists", "6", "2", "831,242"], ["Without correctness", "6", "1", "605,436"], ["Without security", "6", "1", "628,643"],
  ["Without style", "4", "1", "611,976"], ["Combined generalist", "6", "1", "331,052"], ["Without consolidation", "5", "2", "832,017"],
];

export function FinalArchitectureExplorer() {
  const [selected, setSelected] = useState<FinalComponentId>("reviewer");
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const activeStep = step >= 0 ? walkthrough[step] : undefined;
  const activeNode = activeStep?.node;

  useEffect(() => {
    if (!playing || step >= walkthrough.length - 1) return;
    const timer = window.setTimeout(() => {
      const next = step + 1;
      setStep(next);
      setSelected(walkthrough[next].node);
      if (next === walkthrough.length - 1) setPlaying(false);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  const graphNodes = useMemo(() => nodes.map(node => ({
    ...node, data:{...node.data, current:node.id === selected || node.id === activeNode},
  })), [selected, activeNode]);

  const edges = useMemo(() => routes.map(([source, target, from, to]): Edge => {
    const feedback = (source === "verify" || source === "sandbox") && target === "repair";
    const active = target === activeNode && step > 0 && source === walkthrough[step - 1].node;
    const color = active ? "#a58aff" : feedback ? "#ca974e" : "#54536e";
    return {
      id:`${source}-${target}`, source, target, sourceHandle:`source-${from}`, targetHandle:`target-${to}`,
      type:source === "verify" && feedback ? "default" : "smoothstep",
      animated:active && playing,
      markerEnd:{type:MarkerType.ArrowClosed, width:14, height:14, color},
      style:{stroke:color, strokeWidth:active ? 2.2 : 1.4, strokeDasharray:feedback ? "5 4" : undefined},
      label:source === "verify" && feedback ? "retry after rollback" : undefined,
      labelStyle:{fill:"#edbb78", fontSize:10}, labelBgStyle:{fill:"#161723"}, labelBgPadding:[4, 3],
    };
  }), [activeNode, playing, step]);

  function toggleWalkthrough() {
    if (playing) { setPlaying(false); return; }
    if (step < 0 || step === walkthrough.length - 1) { setStep(0); setSelected(walkthrough[0].node); }
    setPlaying(true);
  }
  function inspect(id: FinalComponentId) { setPlaying(false); setSelected(id); }

  return <div className="ex-page">
    <ExplorerHeader eyebrow="Final system" title="Combined generalist + repair agent"
      description="SAAVI's final two-agent design. One combined reviewer finds defects, a separate repair agent fixes them, and the controller keeps tests, verification and publication outside the models. Select a component to inspect it, or play the recorded PR #6 run.">
      <button className="button button-primary" type="button" onClick={toggleWalkthrough}>{playing ? <Pause size={16} /> : <Play size={16} />}{playing ? "Pause walkthrough" : step >= 0 && step < walkthrough.length - 1 ? "Resume walkthrough" : "Play walkthrough"}</button>
    </ExplorerHeader>

    <div className="ex-diagram-layout">
      <section className="panel ex-diagram" aria-label="Interactive final SAAVI architecture">
        <div className="ex-diagram-chrome"><span><Route size={15} aria-hidden /> Combined generalist workflow</span><span>2 agents · controller-owned gates</span></div>
        <div className="ex-graph">
          <ReactFlow colorMode="dark" nodes={graphNodes} edges={edges} nodeTypes={nodeTypes}
            onNodeClick={(_, node) => inspect(node.data.componentId)}
            nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false}
            elementsSelectable={false} elevateNodesOnSelect={false} zoomOnScroll={false} panOnDrag
            minZoom={0.32} maxZoom={1.6} fitView fitViewOptions={{padding:0.1, maxZoom:1}}>
            <Background color="#363448" gap={21} size={1.15} />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </div>
        <div className="ex-legend" aria-label="Node legend">
          {Object.entries(kinds).map(([kind, label]) => <span className={`ex-kind-${kind}`} key={kind}><i aria-hidden />{label}</span>)}
        </div>
        <div className="ex-walkthrough" aria-live={playing ? "off" : "polite"}>
          <div className="ex-walkthrough-icon">{activeStep ? <Play size={15} /> : <CircleHelp size={15} />}</div>
          <div><strong>{activeStep ? `Recorded run, PR #6 · ${step + 1}/${walkthrough.length}` : "Explore the final system"}</strong>
          <p>{activeStep?.text ?? "Play the walkthrough to replay a real production run step by step. Dashed edges are the retry path after a rollback."}</p></div>
          {activeStep && <button className="button button-quiet ex-reset" type="button" aria-label="Reset walkthrough" onClick={() => { setPlaying(false); setStep(-1); setSelected("reviewer"); }}><RotateCcw size={16} /></button>}
        </div>
        <label className="ex-component-picker"><span>Inspect component</span>
          <select value={selected} onChange={event => inspect(event.target.value as FinalComponentId)}>
            {Object.entries(finalComponents).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
          </select>
        </label>
      </section>
      <Inspector id={selected} />
    </div>

    <section className="final-results" aria-label="Results">
      <div className="final-results-head">
        <div><p className="eyebrow">Results</p><h2>How the final architecture performed</h2></div>
        <Link className="button button-secondary" href="/reports/final-project">Full report</Link>
      </div>
      <div className="final-metrics">
        {metrics.map(([v, l]) => <div key={l} className="panel final-metric"><strong className="tabular">{v}</strong><span>{l}</span></div>)}
      </div>
      <div className="final-two">
        <section className="panel final-card">
          <h3>Why one combined reviewer</h3>
          <p>In single-trial Luna development runs, the combined generalist kept the same 6/15 full repairs as all specialists with far fewer review tokens. Removing style guidance cost two passes, so style stayed in the combined prompt.</p>
          <div className="table-scroll"><table className="studio-table">
            <thead><tr><th>Condition</th><th className="num">Full repairs / 15</th><th className="num">Unscored</th><th className="num">Review tokens</th></tr></thead>
            <tbody>{ablation.map(r => <tr key={r[0]} className={r[0] === "Combined generalist" ? "final-row-hit" : undefined}>
              <td>{r[0]}</td><td className="num tabular">{r[1]}</td><td className="num tabular">{r[2]}</td><td className="num tabular">{r[3]}</td></tr>)}</tbody>
          </table></div>
        </section>
        <section className="panel final-card">
          <h3>What changed from the earlier design</h3>
          <ul className="final-diff">
            <li><XCircle size={16} className="out" />Separate correctness, security and style specialists</li>
            <li><CheckCircle2 size={16} className="in" />One combined reviewer pass (about 64% fewer reviewer tokens at the larger budget)</li>
            <li><XCircle size={16} className="out" />Calibration artifact, confidence bands and calibrated repair threshold</li>
            <li><CheckCircle2 size={16} className="in" />Raw confidence: findings above 0.25 are repaired; at or below counts as a clean review</li>
            <li><CheckCircle2 size={16} className="in" />Repair in a separate session from finalized findings, verified by tests and the reviewer</li>
            <li><CheckCircle2 size={16} className="in" />Commit messages carry a summary of the review findings</li>
          </ul>
          <p className="final-note">Production runs use <code>reviewer_mode: &quot;combined_generalist&quot;</code> in Core config v1. The earlier dual-specialist design is still on the <Link href="/architecture">Architecture</Link> tab.</p>
        </section>
      </div>
    </section>
  </div>;
}
