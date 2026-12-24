import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ROLES } from '@/lib/constants';

// Client-side auth guard defers rendering until session is verified in the browser.
export const instant = false;

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell requiredRoles={[ROLES.SUPER_ADMIN]}>
      {children}
    </DashboardShell>
  );
}
