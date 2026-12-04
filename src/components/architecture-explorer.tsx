"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Background, Controls, Handle, MarkerType, Position, ReactFlow,
  type Edge, type Node, type NodeProps, type NodeTypes,
} from "@xyflow/react";
import { ArrowDownRight, CircleHelp, GitCompareArrows, Pause, Play, RotateCcw, Route } from "lucide-react";
import "@xyflow/react/dist/style.css";
import { components, getComponent, kinds, type ComponentId } from "@/components/architecture-model";
import { ExplorerHeader } from "@/components/explorer-ui";

type ComponentNode = Node<{ componentId: ComponentId; current: boolean }, "component">;

const positions: Record<Exclude<ComponentId, "generalist">, [number, number]> = {
  github:[0,0], snapshot:[202,0], controller:[404,0], baseline:[606,0],
  correctness:[404,115], security:[606,115],
  repair:[0,230], calibration:[202,230], consolidation:[404,230],
  sandbox:[0,345], verify:[202,345], publication:[404,345], reporting:[606,345],
};
const nodes: ComponentNode[] = Object.entries(positions).map(([key, [x,y]]) => ({
  id:key, type:"component", position:{x,y}, data:{componentId:key as ComponentId,current:false}, draggable:false,
}));

type Connection = [ComponentId, ComponentId, Position, Position];
const down = Position.Bottom;
const up = Position.Top;
const left = Position.Left;
const right = Position.Right;
const routes: Connection[] = [
  ["github","snapshot",right,left], ["snapshot","controller",right,left],
  ["controller","baseline",right,left], ["baseline","correctness",down,up], ["baseline","security",down,up],
  ["correctness","consolidation",down,up], ["security","consolidation",down,right],
  ["consolidation","calibration",left,right], ["calibration","repair",left,right],
  ["repair","sandbox",down,up], ["sandbox","verify",right,left],
  ["verify","publication",right,left], ["publication","reporting",right,left],
  ["verify","repair",up,down], ["sandbox","repair",left,left],
];

const walkthrough: {node: ComponentId; text: string}[] = [
  {node:"github", text:"The illustrative run starts from a pull request URL."},
  {node:"snapshot", text:"The snapshot port supplies pinned revisions and bounded review context."},
  {node:"controller", text:"The controller tracks the shared resource budget and run state."},
  {node:"baseline", text:"Baseline tests pass in this walkthrough, allowing eligible repairs to proceed later."},
  {node:"correctness", text:"The correctness reviewer examines the provided context."},
  {node:"security", text:"The security reviewer receives the same context without the earlier review output."},
  {node:"consolidation", text:"Deterministic grouping merges duplicates and evaluates evidence."},
  {node:"calibration", text:"A frozen artifact and supported evidence make a finding eligible in this example."},
  {node:"repair", text:"The first proposal targets an eligible finding."},
  {node:"sandbox", text:"Tests pass on the applied patch, so it reaches the originating reviewer."},
  {node:"verify", text:"The originating reviewer rejects the first patch. The controller requests rollback."},
  {node:"repair", text:"The second proposal uses bounded feedback from the rejected attempt."},
  {node:"sandbox", text:"Tests pass on the second patch."},
  {node:"verify", text:"The originating reviewer supports the repair, and the controller retains the patch."},
  {node:"publication", text:"The planned publication adapter receives validation evidence if the publication gates pass."},
  {node:"reporting", text:"The final report records the audit trail, including the rejected attempt."},
];

function FlowNode({ data }: NodeProps<ComponentNode>) {
  const item = getComponent(data.componentId);
  const Icon = item.icon;
  return <div className={`ex-flow-node ex-kind-${item.kind}${data.current ? " is-current" : ""}`}>
    {[up, down, left, right].map(position => <Fragment key={position}>
      <Handle type="target" position={position} id={`target-${position}`} isConnectable={false} />
      <Handle type="source" position={position} id={`source-${position}`} isConnectable={false} />
    </Fragment>)}
    <button className="ex-flow-button nodrag nopan" type="button" aria-label={item.name} aria-pressed={data.current}>
      <span className="ex-flow-icon"><Icon size={16} aria-hidden /></span>
      <span><strong>{item.short}</strong><span className="ex-flow-node-hint">{item.implementation === "Planned adapter" ? "Planned" : kinds[item.kind]}</span></span>
    </button>
  </div>;
}

const nodeTypes = { component:FlowNode } satisfies NodeTypes;

function Inspector({ id }: { id: ComponentId }) {
  const item = getComponent(id);
  const Icon = item.icon;
  return <aside className={`panel ex-inspector ex-kind-${item.kind}`} aria-label="Component inspector">
    <div className="ex-inspector-chrome"><span>Component inspector</span><span className="ex-window-dots" aria-hidden><i/><i/><i/></span></div>
    <div className="ex-inspector-content">
      <div className="ex-inspector-icon"><Icon size={22} aria-hidden /></div>
      <p className="eyebrow">{kinds[item.kind]}</p>
      <h2>{item.name}</h2>
      <span className="ex-inline-tag">{item.implementation}</span>
      <p className="ex-inspector-summary">{item.summary}</p>
      <dl className="ex-inspector-list">
        <div><dt>Input</dt><dd>{item.input}</dd></div>
        <div><dt>Output</dt><dd>{item.output}</dd></div>
        {item.prompt && <div><dt>Model and prompt</dt><dd>The configured client shares the run ledger. <code>{item.prompt}</code> {id === "consolidation" && "applies to the optional assessor."}</dd></div>}
        <div><dt>Trust boundary</dt><dd>{item.trust}</dd></div>
        <div><dt>Resource constraints</dt><dd>{item.constraints}</dd></div>
        <div><dt>Failure handling</dt><dd>{item.failure}</dd></div>
        <div><dt>Relationships</dt><dd>{item.relationship}</dd></div>
      </dl>
      <Link className="button button-secondary ex-inspector-link" href={`/agents/${id}`}>Open component profile</Link>
    </div>
  </aside>;
}

export function ArchitectureExplorer() {
  const [selected, setSelected] = useState<ComponentId>("controller");
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const activeNode = step >= 0 ? walkthrough[step].node : undefined;
  const activeStep = step >= 0 ? walkthrough[step] : undefined;

  useEffect(() => {
    if (!playing || step >= walkthrough.length - 1) return;
    const timer = window.setTimeout(() => {
      const next = step + 1;
      setStep(next);
      setSelected(walkthrough[next].node);
      if (next === walkthrough.length - 1) setPlaying(false);
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  const graphNodes = useMemo(() => nodes.map(node => ({
    ...node, data:{...node.data, current:node.id === selected || node.id === activeNode},
  })), [selected, activeNode]);

  const edges = useMemo(() => routes.map(([source, target, from, to]): Edge => {
    const feedback = (source === "verify" || source === "sandbox") && target === "repair";
    const active = target === activeNode && ((step > 0 && source === walkthrough[step-1].node) || source === "baseline" && target === "security");
    const color = active ? "#a58aff" : feedback ? "#ca974e" : "#54536e";
    return {
      id:`${source}-${target}`, source, target,
      sourceHandle:`source-${from}`, targetHandle:`target-${to}`,
      type:source === "verify" && feedback ? "default" : "smoothstep",
      animated: active && playing,
      markerEnd:{ type: MarkerType.ArrowClosed, width:14, height:14, color },
      style:{stroke:color, strokeWidth:active ? 2.2 : 1.4, strokeDasharray:feedback ? "5 4" : undefined},
      label: source === "verify" && feedback ? "retry after rollback" : undefined,
      labelStyle:{fill:"#edbb78",fontSize:10}, labelBgStyle:{fill:"#161723"}, labelBgPadding:[4, 3],
    };
  }), [activeNode, playing, step]);

  function toggleWalkthrough() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step < 0 || step === walkthrough.length - 1) {
      setStep(0);
      setSelected(walkthrough[0].node);
    }
    setPlaying(true);
  }

  function inspect(id: ComponentId) {
    setPlaying(false);
    setSelected(id);
  }

  return <div className="ex-page">
    <ExplorerHeader eyebrow="System design" title="Architecture Explorer" description="Trace a pull request through review, repair, verification, and publication. Select a component to inspect its contracts and safeguards.">
      <button className="button button-primary" type="button" onClick={toggleWalkthrough}>{playing ? <Pause size={16} /> : <Play size={16} />}{playing ? "Pause walkthrough" : step >= 0 && step < walkthrough.length - 1 ? "Resume walkthrough" : "Play walkthrough"}</button>
    </ExplorerHeader>

    <div className="ex-diagram-layout">
      <section className="panel ex-diagram" aria-label="Interactive SAAVI system architecture">
        <div className="ex-diagram-chrome"><span><Route size={15} aria-hidden /> Dual-specialist workflow</span><span>Controller and adapter ports</span></div>
        <div className="ex-graph">
          <ReactFlow
            colorMode="dark"
            nodes={graphNodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => inspect(node.data.componentId)}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            elevateNodesOnSelect={false}
            zoomOnScroll={false}
            panOnDrag
            minZoom={0.32}
            maxZoom={1.6}
            fitView
            fitViewOptions={{padding:0.1,maxZoom:1}}
          >
            <Background color="#363448" gap={21} size={1.15} />
            <Controls position="bottom-left" showInteractive={false} />
          </ReactFlow>
        </div>
        <div className="ex-legend" aria-label="Node legend">
          {Object.entries(kinds).map(([kind, label]) => <span className={`ex-kind-${kind}`} key={kind}><i aria-hidden />{label}</span>)}
        </div>
        <div className="ex-walkthrough" aria-live={playing ? "off" : "polite"}>
          <div className="ex-walkthrough-icon">{activeStep ? <Play size={15} /> : <CircleHelp size={15} />}</div>
          <div><strong>{activeStep ? `Illustrative walkthrough · ${step+1}/${walkthrough.length}` : "Explore the system"}</strong>
          <p>{activeStep?.text ?? "Repair and publication are conditional. Audit records span the entire run."}</p></div>
          {activeStep && <button className="button button-quiet ex-reset" type="button" aria-label="Reset walkthrough" onClick={() => {setPlaying(false);setStep(-1);setSelected("controller");}}><RotateCcw size={16} /></button>}
        </div>
        <label className="ex-component-picker"><span>Inspect component</span>
          <select value={selected} onChange={event => inspect(event.target.value as ComponentId)}>
            {Object.entries(components).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}
          </select>
        </label>
      </section>
      <Inspector id={selected} />
    </div>

    <section className="panel ex-eval-callout">
      <div className="ex-inspector-icon ex-kind-model"><GitCompareArrows size={20} aria-hidden /></div>
      <div><p className="eyebrow">Separate evaluation condition</p><h2>Generalist baseline</h2><p>One generalist review call provides a comparison for the dual-specialist condition. The benchmark runner remains planned.</p></div>
      <Link className="button button-secondary" href="/evaluation">Evaluation Lab</Link>
      <button className="button button-quiet" type="button" onClick={() => inspect("generalist")}>Inspect generalist <ArrowDownRight size={14} aria-hidden /></button>
    </section>
  </div>;
}
