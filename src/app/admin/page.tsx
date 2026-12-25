import { AdminOverview } from '@/components/admin/AdminOverview';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminDashboardPage() {
  return <AdminOverview />;
}
