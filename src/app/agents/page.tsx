import type { Metadata } from "next";
import { AgentsIndex } from "@/components/agent-explorer";

export const metadata: Metadata = { title: "Agent Explorer" };

export default function AgentsPage() {
  return <AgentsIndex />;
}
