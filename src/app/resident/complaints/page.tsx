import { ComingSoon } from '@/components/common/ComingSoon';
export const instant = false;
export default function Page() {
  return (
    <ComingSoon
      title="Complaints — Coming Soon"
      backHref="/resident"
      backLabel="Back to My Home"
    />
  );
}
