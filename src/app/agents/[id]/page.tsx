import { notFound } from "next/navigation";
import { AgentProfile } from "@/components/agent-explorer";
import { getComponent, isComponent } from "@/components/architecture-model";

export async function generateMetadata({params}: {params: Promise<{id:string}>}) {
  const { id } = await params;
  return {title: isComponent(id) ? getComponent(id).name : "Component unavailable"};
}

export default async function AgentPage({params}: {params: Promise<{id:string}>}) {
  const { id } = await params;
  if (!isComponent(id)) notFound();
  return <AgentProfile id={id} />;
}
