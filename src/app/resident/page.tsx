import { ComingSoon } from '@/components/common/ComingSoon';

export const instant = false;

export default function ResidentDashboardPage() {
  return (
    <ComingSoon
      title="My Home — Coming Soon"
      backHref="/select-portal"
      backLabel="Switch Portal"
    />
  );
}
