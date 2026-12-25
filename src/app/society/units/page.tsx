import { UnitsManager } from '@/components/society/UnitsManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyUnitsPage() {
  return <UnitsManager />;
}
