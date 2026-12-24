import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ROLES } from '@/lib/constants';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell requiredRoles={[ROLES.SUPER_ADMIN]}>
      {children}
    </DashboardShell>
  );
}
