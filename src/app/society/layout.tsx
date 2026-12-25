import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { ROLES } from '@/lib/constants';

// Client-side auth guard defers rendering until session is verified in the browser.
export const instant = false;

export default function SocietyLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell
      requiredRoles={[ROLES.SOCIETY_ADMIN, ROLES.COMMITTEE_MEMBER]}
    >
      {children}
    </DashboardShell>
  );
}
