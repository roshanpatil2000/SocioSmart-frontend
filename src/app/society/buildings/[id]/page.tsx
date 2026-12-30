import { BlockDetailsView } from '@/components/society/BlockDetailsView';

export default async function BlockDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BlockDetailsView buildingId={Number(id)} />;
}
