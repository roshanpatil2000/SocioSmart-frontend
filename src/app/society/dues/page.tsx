import { ComingSoon } from '@/components/common/ComingSoon';
export const instant = false;
export default function Page() {
  return (
    <ComingSoon
      title="Maintenance & Dues — Coming Soon"
      backHref="/society"
      backLabel="Back to Dashboard"
    />
  );
}
