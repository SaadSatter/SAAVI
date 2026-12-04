import { RunExplorer } from "@/components/run-explorer";

export const metadata = { title: "Execution details" };

export default async function RunPage({params}: {params: Promise<{id:string}>}) {
  const { id } = await params;
  return <RunExplorer id={id} />;
}
