import { DemoRequestsTable } from '@/components/admin/DemoRequestsTable';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminDemoRequestsPage() {
  return <DemoRequestsTable />;
}
