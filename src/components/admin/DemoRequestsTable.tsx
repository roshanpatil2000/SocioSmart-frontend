'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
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

const STATUS_META: Record<
  DemoStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: 'New',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-blue-100 text-blue-800',
  },
  scheduled: {
    label: 'Converted',
    badgeClass: 'bg-[#0f766e]/15 text-[#0f766e]',
  },
  closed: {
    label: 'Closed',
    badgeClass: 'bg-green-100 text-green-800',
  },
};

function formatSubmittedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DemoRequestsTable() {
  const [rows, setRows] = useState<DemoRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flashSuccess, setFlashSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | DemoStatus>('all');
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);

  const [activeLead, setActiveLead] = useState<DemoRequestRow | null>(null);
  const [statusDraft, setStatusDraft] = useState<DemoStatus>('pending');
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
          : 'Failed to load demo inquiries.',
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
              : 'Failed to load demo inquiries.',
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

  const stats = useMemo(() => {
    let statNew = 0;
    let statContacted = 0;
    let statConverted = 0;
    let statClosed = 0;

    for (const row of rows) {
      if (row.status === 'pending') statNew += 1;
      else if (row.status === 'contacted') statContacted += 1;
      else if (row.status === 'scheduled') statConverted += 1;
      else if (row.status === 'closed') statClosed += 1;
    }

    return {
      total: rows.length,
      newCount: statNew,
      contacted: statContacted,
      converted: statConverted,
      closed: statClosed,
    };
  }, [rows]);

  function openLeadModal(lead: DemoRequestRow) {
    setActiveLead(lead);
    setStatusDraft(lead.status);
    setNoteDraft(lead.notes ?? '');
  }

  function closeLeadModal() {
    setActiveLead(null);
  }

  async function handleSaveLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeLead) return;

    setSavingId(activeLead.id);
    setError(null);
    setFlashSuccess(null);
    try {
      const token = getToken();
      const updated = await apiRequest<DemoRequestRow>(
        `/demo-requests/${activeLead.id}`,
        {
          method: 'PATCH',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: JSON.stringify({
            status: statusDraft,
            notes: noteDraft,
          }),
        },
      );
      setRows((prev) =>
        prev.map((row) => (row.id === activeLead.id ? updated : row)),
      );
      setFlashSuccess(`Demo inquiry #${activeLead.id} updated successfully.`);
      setActiveLead(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update demo inquiry.',
      );
    } finally {
      setSavingId(null);
    }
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
        row.phone.toLowerCase().includes(q) ||
        (row.city ?? '').toLowerCase().includes(q) ||
        (row.message ?? '').toLowerCase().includes(q) ||
        (row.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const table = useTableSort(
    visibleRows,
    useCallback(
      (
        row: DemoRequestRow,
        key:
          | 'id'
          | 'societyName'
          | 'contactPerson'
          | 'unitsCount'
          | 'createdAt'
          | 'status',
      ) => row[key],
      [],
    ),
    { key: 'createdAt', direction: 'desc' },
  );

  const filterTabs: {
    key: 'all' | DemoStatus;
    label: string;
    count: number;
  }[] = [
    { key: 'all', label: 'All', count: stats.total },
    { key: 'pending', label: 'New', count: stats.newCount },
    { key: 'contacted', label: 'Contacted', count: stats.contacted },
    { key: 'scheduled', label: 'Converted', count: stats.converted },
    { key: 'closed', label: 'Closed', count: stats.closed },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            SaaS Demo Inquiries
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Prospective societies and gated communities requesting personalized
            product walkthroughs.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRows()}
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
            href="/"
            target="_blank"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-arrow-up-right-from-square text-xs leading-none"
            />
            <span>Preview Public Form</span>
          </Link>
        </div>
      </div>

      {/* Flash Alerts */}
      {flashSuccess && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <span>{flashSuccess}</span>
          <button
            type="button"
            onClick={() => setFlashSuccess(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* 5 Summary KPI Cards (PHP parity) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total Inquiries
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-amber-600">
            New Requests
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">
            {stats.newCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-sky-600 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-sky-600">
            Contacted
          </div>
          <div className="mt-1 text-2xl font-extrabold text-sky-600">
            {stats.contacted}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#0d9488] bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-[#0f766e]">
            Converted
          </div>
          <div className="mt-1 text-2xl font-extrabold text-[#0f766e]">
            {stats.converted}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-green-600 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-green-600">
            Closed
          </div>
          <div className="mt-1 text-2xl font-extrabold text-green-600">
            {stats.closed}
          </div>
        </div>
      </div>

      {/* Filter Tabs with Counts & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setFilter(tab.key);
                table.setPage(1);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === tab.key
                  ? 'bg-[#0f766e] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label} ({tab.count})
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

      {/* Inquiries Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader
                  label="Lead #"
                  sortKey="id"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Society Details"
                  sortKey="societyName"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Contact Person"
                  sortKey="contactPerson"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Flats"
                  sortKey="unitsCount"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <th className="px-4 py-3">Message &amp; Notes</th>
                <SortableHeader
                  label="Submitted"
                  sortKey="createdAt"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <SortableHeader
                  label="Status"
                  sortKey="status"
                  sort={table.sort}
                  onToggle={table.toggleSort}
                />
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading demo inquiries...
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No demo inquiries found for this filter.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => {
                  const meta = STATUS_META[row.status];
                  return (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 font-bold text-slate-900">
                        #{row.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {row.societyName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {row.city || 'City Not Specified'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {row.contactPerson}
                        </div>
                        <div className="text-xs">
                          <a
                            href={`tel:${row.phone.replace(/\s+/g, '')}`}
                            className="text-[#0f766e] hover:underline"
                          >
                            {row.phone}
                          </a>
                        </div>
                        <div className="text-xs text-slate-500">
                          <a
                            href={`mailto:${row.email}`}
                            className="break-all hover:text-[#0f766e] hover:underline"
                          >
                            {row.email}
                          </a>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="inline-block rounded-full border border-transparent bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {row.unitsCount > 0
                            ? `${row.unitsCount} units`
                            : 'N/A'}
                        </span>
                      </td>
                      <td className="min-w-[180px] max-w-[280px] px-4 py-3">
                        {row.message && (
                          <div className="mb-1 break-words rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs leading-relaxed text-slate-700">
                            &ldquo;{row.message}&rdquo;
                          </div>
                        )}
                        {row.notes && (
                          <div className="break-words text-xs italic text-[#0f766e]">
                            Internal: {row.notes}
                          </div>
                        )}
                        {!row.message && !row.notes && (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatSubmittedAt(row.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openLeadModal(row)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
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

      {/* Manage Lead Modal (PHP parity) */}
      {activeLead &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeLeadModal}
          >
            <div
              className="animate-pop-in relative w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeLeadModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              <h2 className="pr-8 text-lg font-bold text-slate-900">
                Manage Lead #{activeLead.id} ({activeLead.societyName})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {activeLead.contactPerson} | {activeLead.phone} |{' '}
                {activeLead.email}
              </p>

              <form onSubmit={handleSaveLead} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Workflow Status *
                  </label>
                  <select
                    required
                    value={statusDraft}
                    onChange={(e) =>
                      setStatusDraft(e.target.value as DemoStatus)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="pending">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="scheduled">Converted</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Internal Sales / Admin Notes
                  </label>
                  <textarea
                    rows={3}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Enter call notes, scheduled date/time, or custom requirements..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeLeadModal}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingId === activeLead.id}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f] disabled:opacity-60"
                  >
                    {savingId === activeLead.id ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
