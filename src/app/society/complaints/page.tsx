import { ComplaintsManager } from '@/components/society/ComplaintsManager';

// Client-side auth guard in SocietyLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function SocietyComplaintsPage() {
  return <ComplaintsManager />;
}
