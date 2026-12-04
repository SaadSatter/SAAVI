"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { maxImportBytes, mergeDatasets, parseDataset, parseJson, selectSource } from "./dataset";
import { demoDataset } from "./demo";
import { emptyDataset, Source, type Dataset } from "./schema";

const dataKey = "saavi-studio:telemetry:v1";
const sourceKey = "saavi-studio:source:v1";
const changeEvent = "saavi-studio:storage";
type Studio = {
  dataset: Dataset;
  source: Source;
  setSource: (value: Source) => void;
  importJson: (text:string) => Promise<{added:number; duplicates:number}>;
  storageError: boolean;
  clearImports: () => void;
};
const StudioContext = createContext<Studio | null>(null);

function readKey(key: string) {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeKey(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    throw new Error("Browser storage is unavailable or full. The import could not be saved.");
  }
  window.dispatchEvent(new Event(changeEvent));
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(changeEvent, callback);
  return () => {
    window.removeEventListener("storage",callback);
    window.removeEventListener(changeEvent,callback);
  };
}

function browserDataset(text: string) {
  return text ? parseDataset(JSON.parse(text)) : emptyDataset;
}

const getData = () => readKey(dataKey);
const getSource = () => readKey(sourceKey);
const getServerValue = () => "";

export function StudioProvider({ initialData, children }: {initialData:Dataset; children:ReactNode}) {
  const storedData = useSyncExternalStore(subscribe,getData,getServerValue);
  const storedSource = useSyncExternalStore(subscribe,getSource,getServerValue);
  const [all, storageError] = useMemo(() => {
    let base = demoDataset;
    try {
      base = mergeDatasets(demoDataset,initialData).dataset;
      return [mergeDatasets(base,browserDataset(storedData)).dataset, false] as const;
    } catch {
      return [base, true] as const;
    }
  },[initialData,storedData]);
  const source = Source.safeParse(storedSource).data ?? "demo";
  const dataset = useMemo(() => selectSource(all,source),[all,source]);
  const setSource = useCallback((value:Source) => writeKey(sourceKey,value),[]);
  const importJson = useCallback(async (text: string) => {
    if (storageError) throw new Error("The current browser dataset is invalid or conflicts with a local import.");
    const incoming = parseDataset(parseJson(text));
    if (incoming.runs.length + incoming.benchmarks.length === 0) throw new Error("The telemetry file has no runs or benchmarks.");

    function persist() {
      const current = browserDataset(getData());
      const base = mergeDatasets(demoDataset,initialData).dataset;
      const combined = mergeDatasets(base,current).dataset;
      const {added,duplicates} = mergeDatasets(combined,incoming);
      if (added) {
        const updated = mergeDatasets(current,incoming).dataset;
        const json = JSON.stringify(updated);
        if (new TextEncoder().encode(json).length > maxImportBytes) throw new Error("The browser telemetry store exceeds 2 MiB.");
        writeKey(dataKey,json);
      }
      const firstSource = incoming.runs[0]?.source ?? incoming.benchmarks[0]?.source;
      if (firstSource) setSource(firstSource);
      return {added,duplicates};
    }
    return navigator.locks ? navigator.locks.request(dataKey,persist) : persist();
  },[initialData,setSource,storageError]);
  const clearImports = useCallback(() => {
    try { window.localStorage.removeItem(dataKey); } catch { /* storage unavailable */ }
    window.dispatchEvent(new Event(changeEvent));
  },[]);
  return <StudioContext.Provider value={{source,dataset,setSource,importJson,storageError,clearImports}}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const context = useContext(StudioContext);
  if (!context) throw new Error("StudioProvider is missing.");
  return context;
}
