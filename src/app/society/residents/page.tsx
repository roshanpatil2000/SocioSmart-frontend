import { ResidentsManager } from '@/components/society/ResidentsManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyResidentsPage() {
  return <ResidentsManager />;
}
