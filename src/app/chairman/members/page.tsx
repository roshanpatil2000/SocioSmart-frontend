import { ComingSoon } from '@/components/common/ComingSoon';
export const instant = false;
export default function Page() {
  return (
    <ComingSoon
      title="Members — Coming Soon"
      backHref="/chairman"
      backLabel="Back to Dashboard"
    />
  );
}
