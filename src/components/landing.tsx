"use client";

import { motion, useReducedMotion } from "motion/react";
import { Braces, Check, ChevronDown, CircleDot, Cpu, GitPullRequest, LockKeyhole, Network, Repeat2, ShieldCheck, SlidersHorizontal, Workflow } from "lucide-react";
import Link from "next/link";
import { useState, type KeyboardEvent } from "react";

const circuit = [
  { id: "pr", title: "Pull request", type: "Input", icon: GitPullRequest, tone: "slate", detail: "The repository port supplies the controller with a pinned snapshot. The live GitHub adapter loads it from an open pull request." },
  { id: "controller", title: "Controller", type: "Orchestration", icon: Cpu, tone: "violet", detail: "The controller owns deadlines, state transitions, repair limits, and publication gates." },
  { id: "correctness", title: "Correctness", type: "Specialist", icon: Braces, tone: "cyan", detail: "The correctness reviewer independently checks behavior and produces structured, located findings." },
  { id: "security", title: "Security", type: "Specialist", icon: LockKeyhole, tone: "violet", detail: "The security reviewer independently checks trust boundaries using the same bounded review context." },
  { id: "repair", title: "Repair & verify", type: "Validation loop", icon: Repeat2, tone: "emerald", detail: "Eligible findings enter a bounded repair loop. Tests and originating reviewers gate retention." },
] as const;

export function LandingCircuit() {
  const [selected, setSelected] = useState<(typeof circuit)[number]["id"]>("controller");
  const active = circuit.find(node => node.id === selected) ?? circuit[1];
  const reduceMotion = useReducedMotion();

  return (
    <div className="circuit">
      <div className="circuit-chrome">
        <span><Workflow size={16} /> Review circuit</span>
        <span className="circuit-demo"><i />Illustrative workflow</span>
      </div>
      <div className="circuit-board">
        <div className="circuit-glow" aria-hidden="true" />
        <svg className="circuit-traces" viewBox="0 0 640 385" preserveAspectRatio="none" aria-hidden="true">
          <path d="M320 76V108" />
          <path d="M320 171V187Q320 194 311 194H166Q154 194 154 205V219 M320 171V187Q320 194 330 194H475Q486 194 486 205V219" />
          <path d="M154 277V293Q154 303 164 303H308Q320 303 320 313V330 M486 277V293Q486 303 475 303H333Q320 303 320 313V330" />
          <path className="circuit-secondary-trace" d="M166 172H55Q40 172 40 157V74 M474 172H586Q602 172 602 157V74 M99 286V326Q99 336 91 344L75 360 M541 286V326Q541 336 549 344L565 360" />
          <path className="circuit-signal" d="M320 76V108 M320 171V187Q320 194 311 194H166Q154 194 154 205V219 M320 171V187Q320 194 330 194H475Q486 194 486 205V219 M154 277V293Q154 303 164 303H308Q320 303 320 313V330 M486 277V293Q486 303 475 303H333Q320 303 320 313V330" />
          <g className="circuit-connectors"><circle cx="320" cy="194" r="4" /><circle cx="320" cy="303" r="4" /></g>
        </svg>
        {circuit.map(({ id, icon: Icon, title, tone, type }) => (
          <button
            key={id}
            className={`circuit-node circuit-node-${id} tone-${tone}`}
            type="button"
            aria-pressed={selected === id}
            onClick={() => setSelected(id)}
          >
            <span className="circuit-icon"><Icon size={19} strokeWidth={1.8} /></span>
            <span><strong>{title}</strong><small>{type}</small></span>
          </button>
        ))}
      </div>
      <div className="circuit-readout" aria-live="polite">
        <CircleDot size={16} />
        <motion.span key={selected} initial={reduceMotion || selected === "controller" ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>{active.detail}</motion.span>
      </div>
    </div>
  );
}

const phases = [
  {
    title: "Specialist review", icon: Network, heading: "Two independent perspectives.",
    description: "Correctness and security reviewers inspect the same bounded snapshot without sharing their outputs. The controller retains reviewer provenance when it consolidates overlapping findings.",
    checks: ["Shared aggregate review budget", "Structured and located findings", "Separate evaluation condition for the generalist"],
  },
  {
    title: "Confidence gates", icon: SlidersHorizontal, heading: "Evidence sets the repair boundary.",
    description: "The controller consolidates equivalent findings and checks that their evidence is grounded. A frozen confidence artifact and a configured threshold determine which findings can proceed.",
    checks: ["Deterministic consolidation by default", "Frozen confidence calibration", "Suggestions retained when calibration is unavailable"],
  },
  {
    title: "Repair loop", icon: Repeat2, heading: "A failed patch can inform a retry.",
    description: "Once baseline tests pass, the repair agent proposes a focused patch for eligible findings. A rejected change is discarded, and bounded test or verifier feedback can guide the second attempt.",
    checks: ["At most two repair attempts per run", "Failing checks retain their audit evidence", "Invalid proposals receive error-only feedback"],
  },
  {
    title: "Validation", icon: ShieldCheck, heading: "Verified changes need a publication gate.",
    description: "A retained patch requires passing after-change tests and support from the originating reviewers. The controller checks write policy before invoking the publication port.",
    checks: ["Baseline and final checks must collect tests", "Publication can be blocked or fail", "Verified changes are pushed to the PR head"],
  },
];

export function WorkflowPreview() {
  const [index, setIndex] = useState(0);
  const active = phases[index];
  const reduceMotion = useReducedMotion();

  function handleKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const targetIndex = event.key === "ArrowRight" ? (index + 1) % phases.length
      : event.key === "ArrowLeft" ? (index + phases.length - 1) % phases.length
      : event.key === "Home" ? 0
      : event.key === "End" ? phases.length - 1 : undefined;
    if (targetIndex === undefined) return;
    event.preventDefault();
    setIndex(targetIndex);
    document.getElementById(`workflow-tab-${targetIndex}`)?.focus();
  }

  return (
    <div className="workflow-preview">
      <div className="workflow-tabs" role="tablist" aria-label="Review lifecycle">
        {phases.map(({ icon: Icon, title }, i) => (
          <button key={title} type="button" role="tab" aria-selected={i === index} aria-controls="workflow-pane" id={`workflow-tab-${i}`}
            tabIndex={i === index ? 0 : -1} onClick={() => setIndex(i)} onKeyDown={handleKeys}>
            <Icon size={20} /><span>{title}</span><ChevronDown className="workflow-chevron" size={15} />
          </button>
        ))}
      </div>
      <div className="workflow-pane" id="workflow-pane" role="tabpanel" aria-labelledby={`workflow-tab-${index}`} tabIndex={0}>
        <motion.div className="workflow-copy" key={index} initial={reduceMotion || index === 0 ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.23 }}>
          <div className="workflow-main-copy">
            <h3>{active.heading}</h3>
            <p>{active.description}</p>
            <Link className="button button-secondary" href="/architecture"><Network size={16} />Inspect the system</Link>
          </div>
          <ul>
            {active.checks.map(check => <li key={check}><Check size={17} />{check}</li>)}
          </ul>
        </motion.div>
      </div>
    </div>
  );
}
