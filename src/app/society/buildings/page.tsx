import { BuildingsManager } from '@/components/society/BuildingsManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyBuildingsPage() {
  return <BuildingsManager />;
}
