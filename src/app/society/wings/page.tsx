import { WingsManager } from '@/components/society/WingsManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyWingsPage() {
  return <WingsManager />;
}
