import { UsersManager } from '@/components/admin/UsersManager';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminUsersPage() {
  return <UsersManager />;
}
