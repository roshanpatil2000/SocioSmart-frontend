import { ChairmenManager } from '@/components/society/ChairmenManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyChairmenPage() {
  return <ChairmenManager />;
}
