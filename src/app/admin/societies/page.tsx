import { SocietiesTable } from '@/components/admin/SocietiesTable';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminSocietiesPage() {
  return <SocietiesTable />;
}
