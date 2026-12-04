"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyCode({code}: {code:string}) {
  const [status,setStatus]=useState<"ready"|"copied"|"error">("ready");
  return <div className="doc-code">
    <button type="button" className="button button-quiet" onClick={async ()=>{
      try {
        await navigator.clipboard.writeText(code);
        setStatus("copied");
      } catch {
        setStatus("error");
      }
    }}>{status==="copied" ? <Check size={14}/> : <Copy size={14}/>} {status==="copied" ? "Copied" : status==="error" ? "Select text to copy" : "Copy"}</button>
    <pre><code>{code}</code></pre>
    <span className="sr-only" aria-live="polite">{status==="copied" ? "Copied to clipboard" : status==="error" ? "Copy failed" : ""}</span>
  </div>;
}
