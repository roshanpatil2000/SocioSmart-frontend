'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PaginationBar,
  SortableHeader,
  TableSearchInput,
  useTableSort,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type DemoStatus = 'pending' | 'contacted' | 'scheduled' | 'closed';

interface DemoRequestRow {
  id: number;
  contactPerson: string;
  societyName: string;
  phone: string;
  email: string;
  city: string | null;
  unitsCount: number;
  message: string | null;
  status: DemoStatus;
  notes: string | null;
  createdAt: string;
}

const STATUS_OPTIONS: DemoStatus[] = [
  'pending',
  'contacted',
  'scheduled',
  'closed',
];

const STATUS_BADGE: Record<DemoStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  contacted: 'bg-blue-100 text-blue-800',
  scheduled: 'bg-violet-100 text-violet-800',
  closed: 'bg-slate-200 text-slate-700',
};

export function DemoRequestsTable() {
  const [rows, setRows] = useState<DemoRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | DemoStatus>('all');
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [activeNoteRow, setActiveNoteRow] = useState<DemoRequestRow | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const data = await apiRequest<DemoRequestRow[]>('/demo-requests', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setRows(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load demo requests.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getToken();

    apiRequest<DemoRequestRow[]>('/demo-requests', {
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
              : 'Failed to load demo requests.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function updateLead(
    id: number,
    payload: { status?: DemoStatus; notes?: string },
  ) {
    setSavingId(id);
    setError(null);
    try {
      const token = getToken();
      const updated = await apiRequest<DemoRequestRow>(`/demo-requests/${id}`, {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify(payload),
      });
      setRows((prev) => prev.map((row) => (row.id === id ? updated : row)));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update demo request.',
      );
    } finally {
      setSavingId(null);
    }
  }

  function openNotes(row: DemoRequestRow) {
    setActiveNoteRow(row);
    setNoteDraft(row.notes ?? '');
  }

  async function saveNotes() {
    if (!activeNoteRow) return;
    await updateLead(activeNoteRow.id, { notes: noteDraft });
    setActiveNoteRow(null);
  }

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filter !== 'all' && row.status !== filter) return false;
      if (!q) return true;
      return (
        row.societyName.toLowerCase().includes(q) ||
        row.contactPerson.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        (row.city ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const table = useTableSort(
    visibleRows,
    useCallback(
      (
        row: DemoRequestRow,
        key: 'id' | 'societyName' | 'contactPerson' | 'unitsCount' | 'status',
      ) => row[key],
      [],
    ),
    { key: 'id', direction: 'desc' },
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Demo Requests
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review incoming inquiries, update status, and track internal notes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRows()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <i aria-hidden="true" className="fi fi-rr-refresh text-xs leading-none" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter chips & search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', ...STATUS_OPTIONS] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setFilter(status);
                table.setPage(1);
              }}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize transition ${
                filter === status
                  ? 'bg-[#0f766e] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <TableSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            table.setPage(1);
          }}
          placeholder="Search society, contact, email..."
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="ID" sortKey="id" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Society" sortKey="societyName" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Contact" sortKey="contactPerson" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Flats" sortKey="unitsCount" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading demo requests...
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No demo requests found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      #{row.id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.societyName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.city ?? '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.contactPerson}
                      </div>
                      <div className="text-xs text-slate-500">{row.email}</div>
                      <div className="text-xs text-slate-500">{row.phone}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.unitsCount || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void updateLead(row.id, {
                            status: e.target.value as DemoStatus,
                          })
                        }
                        className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold capitalize outline-none focus:border-[#0f766e] ${STATUS_BADGE[row.status]}`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-3 text-xs text-slate-600">
                      {row.message ?? '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openNotes(row)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-edit text-[11px] leading-none"
                        />
                        <span>{row.notes ? 'Edit Note' : 'Add Note'}</span>
                      </button>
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

      {/* Notes Modal */}
      {activeNoteRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={() => setActiveNoteRow(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900">
              Notes — #{activeNoteRow.id} {activeNoteRow.societyName}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Internal notes are visible only to Super Admins.
            </p>
            <textarea
              rows={4}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Add call notes or follow-up details..."
              className="mt-4 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveNoteRow(null)}
                className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingId === activeNoteRow.id}
                onClick={() => void saveNotes()}
                className="rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-60"
              >
                {savingId === activeNoteRow.id ? 'Saving...' : 'Save Note'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
