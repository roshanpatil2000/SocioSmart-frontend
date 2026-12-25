import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';

// Client-side auth guard defers rendering until session is verified in the browser.
export const instant = false;

export default function ResidentLayout({ children }: { children: ReactNode }) {
  return <DashboardShell requiredPortal="resident">{children}</DashboardShell>;
}
