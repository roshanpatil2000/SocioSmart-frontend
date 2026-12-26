import { SocietyFinancialDetails } from '@/components/admin/SocietyFinancialDetails';

export const instant = false;

export default async function Page({
  params,
}: {
  params: Promise<{ societyId: string }>;
}) {
  const { societyId } = await params;
  return <SocietyFinancialDetails societyId={societyId} />;
}
