import { AuditLogsTable } from '@/components/admin/AuditLogsTable';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

export default function AdminAuditLogsPage() {
  return <AuditLogsTable />;
}
