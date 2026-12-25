'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PaginationBar,
  SortableHeader,
  TableFilterBar,
  useTableSort,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface AuditLogRow {
  id: number;
  societyId: number | null;
  societyCode: string | null;
  societyName: string | null;
  actorEmail: string | null;
  actorName: string | null;
  action: string;
  details: string | null;
  ipAddress: string | null;
  createdAt: string;
}

const LIMIT_OPTIONS = [25, 50, 100, 200] as const;

export function AuditLogsTable() {
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [limit, setLimit] = useState<number>(50);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.action.toLowerCase().includes(q) ||
        (row.actorName ?? '').toLowerCase().includes(q) ||
        (row.actorEmail ?? '').toLowerCase().includes(q) ||
        (row.societyName ?? '').toLowerCase().includes(q) ||
        (row.details ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: AuditLogRow,
        key: 'createdAt' | 'action' | 'actorName' | 'societyName' | 'ipAddress',
      ) => row[key] ?? '',
      [],
    ),
    { key: 'createdAt', direction: 'desc' },
  );

  const loadRows = useCallback(async (requestedLimit: number) => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const data = await apiRequest<AuditLogRow[]>(
        `/audit-logs?limit=${requestedLimit}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      setRows(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load audit logs.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getToken();

    apiRequest<AuditLogRow[]>(`/audit-logs?limit=${limit}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load audit logs.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [limit]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Audit Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track authentication events and platform administration activity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={limit}
            aria-label="Number of logs to show"
            onChange={(e) => {
              setLoading(true);
              setLimit(Number(e.target.value));
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#0f766e]"
          >
            {LIMIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                Latest {opt}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadRows(limit)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-refresh text-xs leading-none"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <TableFilterBar
        searchLabel="Search Logs"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search action, actor, society, details..."
        hasFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('');
          table.setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Time" sortKey="createdAt" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Action" sortKey="action" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Actor" sortKey="actorName" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Society" sortKey="societyName" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Details</th>
                <SortableHeader label="IP" sortKey="ipAddress" sort={table.sort} onToggle={table.toggleSort} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading audit logs...
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No audit activity recorded yet.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.action}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-slate-800">
                        {row.actorName ?? 'System'}
                      </div>
                      {row.actorEmail && (
                        <div className="text-xs text-slate-500">
                          {row.actorEmail}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {row.societyName
                        ? `${row.societyName}${row.societyCode ? ` (${row.societyCode})` : ''}`
                        : 'Global Platform'}
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-xs text-slate-600">
                      {row.details ?? '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      {row.ipAddress ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={table.page}
          totalPages={table.totalPages}
          totalItems={table.totalItems}
          pageSize={table.pageSize}
          onPageChange={table.setPage}
          onPageSizeChange={table.setPageSize}
        />
      </div>
    </div>
  );
}
