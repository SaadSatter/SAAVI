import { RepositoryDetail } from "@/components/analytics-repository";

export default async function RepositoryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RepositoryDetail id={id} />;
}
