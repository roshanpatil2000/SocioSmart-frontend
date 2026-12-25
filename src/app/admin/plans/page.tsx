import { PlansManager } from '@/components/admin/PlansManager';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminPlansPage() {
  return <PlansManager />;
}
