import type { Metadata } from "next";
import { RunsIndex } from "@/components/run-explorer";

export const metadata: Metadata = { title: "Run Explorer" };

export default function RunsPage() {
  return <RunsIndex />;
}
