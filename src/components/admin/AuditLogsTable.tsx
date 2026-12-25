'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FILTER_SELECT_CLASS,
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

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

const LIMIT_OPTIONS = [25, 50, 100, 200] as const;

function formatDatePart(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTimePart(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AuditLogsTable() {
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [limit, setLimit] = useState<number>(50);
  const [search, setSearch] = useState('');
  const [filterSocietyId, setFilterSocietyId] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const actionOptions = useMemo(() => {
    const unique = new Set(rows.map((r) => r.action).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filterSocietyId && String(row.societyId ?? '') !== filterSocietyId) {
        return false;
      }
      if (filterAction && row.action !== filterAction) return false;
      if (!q) return true;
      return (
        row.action.toLowerCase().includes(q) ||
        (row.actorName ?? '').toLowerCase().includes(q) ||
        (row.actorEmail ?? '').toLowerCase().includes(q) ||
        (row.societyName ?? '').toLowerCase().includes(q) ||
        (row.societyCode ?? '').toLowerCase().includes(q) ||
        (row.details ?? '').toLowerCase().includes(q) ||
        (row.ipAddress ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterSocietyId, filterAction, search]);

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

  const hasFilters = Boolean(
    search.trim() || filterSocietyId || filterAction,
  );

  function resetFilters() {
    setSearch('');
    setFilterSocietyId('');
    setFilterAction('');
    table.setPage(1);
  }

  const loadRows = useCallback(async (requestedLimit: number) => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const [data, socList] = await Promise.all([
        apiRequest<AuditLogRow[]>(`/audit-logs?limit=${requestedLimit}`, {
          headers,
        }),
        apiRequest<SocietyOption[]>('/societies', { headers }),
      ]);
      setRows(data);
      setSocieties(socList);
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
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    Promise.all([
      apiRequest<AuditLogRow[]>(`/audit-logs?limit=${limit}`, { headers }),
      apiRequest<SocietyOption[]>('/societies', { headers }),
    ])
      .then(([data, socList]) => {
        if (!active) return;
        setRows(data);
        setSocieties(socList);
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
      {/* Page Header (PHP parity) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-transparent bg-purple-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-purple-800">
              Security &amp; Audit Trail
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Super Admin Platform Console
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Audit &amp; Security Logs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Chronological ledger of platform activity, security events, and
            administrative changes across all housing societies.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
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
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-refresh text-xs leading-none"
            />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-arrow-left text-xs leading-none"
            />
            <span>Back to Dashboard</span>
          </Link>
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

      {/* Reusable 2-line Filter Bar */}
      <TableFilterBar
        searchLabel="Search Keyword"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search event, details, actor, or IP..."
        hasFilters={hasFilters}
        onReset={resetFilters}
        fields={[
          {
            label: 'Filter Society',
            control: (
              <select
                value={filterSocietyId}
                onChange={(e) => {
                  setFilterSocietyId(e.target.value);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Societies (Global Scope)</option>
                {societies.map((soc) => (
                  <option key={soc.id} value={soc.id}>
                    {soc.name} ({soc.code})
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Event Type',
            control: (
              <select
                value={filterAction}
                onChange={(e) => {
                  setFilterAction(e.target.value);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Event Types</option>
                {actionOptions.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
            ),
          },
        ]}
      />

      {/* Activity Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-time-past text-sm leading-none text-[#0f766e]"
            />
            <span>Activity Ledger</span>
          </div>
          <div className="text-xs font-semibold text-slate-500">
            Showing {table.paginatedRows.length} of {filteredRows.length} total
            events
          </div>
        </div>

        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[940px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader
                  label="Timestamp"
                  sortKey="createdAt"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Action / Event"
                  sortKey="action"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <th className="px-4 py-3">Event Details</th>
                <SortableHeader
                  label="Actor"
                  sortKey="actorName"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Society Scope"
                  sortKey="societyName"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="IP Address"
                  sortKey="ipAddress"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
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
                    No audit log records found matching the specified criteria.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="text-xs font-semibold text-slate-900">
                        {formatDatePart(row.createdAt)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatTimePart(row.createdAt)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-block rounded-full border border-transparent bg-[#0f766e]/15 px-2.5 py-0.5 text-xs font-bold text-[#0f766e]">
                        {row.action}
                      </span>
                    </td>
                    <td className="min-w-[240px] max-w-[360px] break-words px-4 py-3 text-xs leading-relaxed text-slate-700">
                      {row.details ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      {row.actorName ? (
                        <>
                          <div className="text-xs font-semibold text-slate-900">
                            {row.actorName}
                          </div>
                          {row.actorEmail && (
                            <div className="text-[11px] text-slate-500">
                              {row.actorEmail}
                            </div>
                          )}
                        </>
                      ) : (
                        <span className="text-xs italic text-slate-500">
                          System / Guest
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.societyName ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {row.societyCode && (
                            <span className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              {row.societyCode}
                            </span>
                          )}
                          <span className="text-xs font-semibold text-slate-900">
                            {row.societyName}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-block rounded-full border border-transparent bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          Global Platform
                        </span>
                      )}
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
