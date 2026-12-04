import type { Metadata } from "next";
import { ArchitectureExplorer } from "@/components/architecture-explorer";

export const metadata: Metadata = { title: "Architecture Explorer" };

export default function ArchitecturePage() {
  return <ArchitectureExplorer />;
}
