import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout/DashboardShell';

// Client-side auth guard defers rendering until session is verified in the browser.
export const instant = false;

export default function ChairmanLayout({ children }: { children: ReactNode }) {
  return <DashboardShell requiredPortal="chairman">{children}</DashboardShell>;
}
