import type { Metadata } from "next";
import { FinalArchitectureExplorer } from "@/components/final-architecture-explorer";
import "./final.css";

export const metadata: Metadata = { title: "Final Architecture" };

export default function FinalArchitecturePage() {
  return <FinalArchitectureExplorer />;
}
