'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  FILTER_SELECT_CLASS,
  PaginationBar,
  SortableHeader,
  TableFilterBar,
  useTableSort,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

type ComplaintStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
type ComplaintPriority = 'low' | 'normal' | 'high' | 'urgent';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface UserOption {
  id: number;
  name: string;
  email: string;
  role: { name: string; displayName: string };
}

interface ComplaintRow {
  id: number;
  societyId: number;
  unitId: number | null;
  title: string;
  description: string;
  category: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  resolution: string | null;
  resolvedAt: string | null;
  createdAt: string;
  unit?: { id: number; unitNumber: string; building: { id: number; name: string } } | null;
  reporter?: { id: number; name: string; email: string } | null;
  assignee?: { id: number; name: string; email: string } | null;
}

const STATUS_OPTIONS: ComplaintStatus[] = [
  'open',
  'in_progress',
  'resolved',
  'closed',
];

const PRIORITY_OPTIONS: ComplaintPriority[] = [
  'low',
  'normal',
  'high',
  'urgent',
];

const STATUS_BADGE: Record<ComplaintStatus, string> = {
  open: 'bg-red-100 text-red-700',
  in_progress: 'bg-amber-100 text-amber-800',
  resolved: 'bg-green-100 text-green-800',
  closed: 'bg-slate-200 text-slate-700',
};

const PRIORITY_BADGE: Record<ComplaintPriority, string> = {
  low: 'bg-slate-200 text-slate-700',
  normal: 'bg-blue-100 text-blue-800',
  high: 'bg-amber-100 text-amber-800',
  urgent: 'bg-red-100 text-red-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function ComplaintsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [users, setUsers] = useState<UserOption[]>([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<ComplaintRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('maintenance');
  const [priority, setPriority] = useState<ComplaintPriority>('normal');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [manageRow, setManageRow] = useState<ComplaintRow | null>(null);
  const [assignedTo, setAssignedTo] = useState('');
  const [resolution, setResolution] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus && r.status !== filterStatus) return false;
      if (filterPriority && r.priority !== filterPriority) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.reporter?.name ?? '').toLowerCase().includes(q) ||
        (r.assignee?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterStatus, filterPriority, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: ComplaintRow,
        key: 'id' | 'title' | 'category' | 'priority' | 'status' | 'createdAt',
      ) => row[key],
      [],
    ),
    { key: 'createdAt', direction: 'desc' },
  );

  const loadSocietyData = useCallback(async (socId: string) => {
    if (!socId) {
      setUsers([]);
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [cList, uList] = await Promise.all([
        apiRequest<ComplaintRow[]>(`/complaints?societyId=${socId}`, {
          headers,
        }),
        apiRequest<UserOption[]>(`/users?societyId=${socId}&status=active`, {
          headers,
        }),
      ]);
      setRows(cList);
      setUsers(uList);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load complaints.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const user = getStoredUser();
    if (!user) return;
    const headers = getAuthHeaders();

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanDelete(
      user.role === ROLES.SUPER_ADMIN || user.role === ROLES.SOCIETY_ADMIN,
    );

    if (user.role === ROLES.SUPER_ADMIN) {
      setIsSuperAdmin(true);
      apiRequest<SocietyOption[]>('/societies', { headers })
        .then(async (socList) => {
          if (!active) return;
          setSocieties(socList);
          const params = new URLSearchParams(window.location.search);
          const preferredId =
            params.get('id') ??
            params.get('societyId') ??
            localStorage.getItem('sm_admin_society_id') ??
            '';
          const firstSocId =
            preferredId && socList.some((s) => String(s.id) === preferredId)
              ? preferredId
              : socList[0]
                ? String(socList[0].id)
                : '';
          setSelectedSocietyId(firstSocId);
          if (!firstSocId) {
            setLoading(false);
            return;
          }
          const [cList, uList] = await Promise.all([
            apiRequest<ComplaintRow[]>(`/complaints?societyId=${firstSocId}`, {
              headers,
            }),
            apiRequest<UserOption[]>(
              `/users?societyId=${firstSocId}&status=active`,
              { headers },
            ),
          ]);
          if (!active) return;
          setRows(cList);
          setUsers(uList);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load complaints.',
          );
          setLoading(false);
        });
    } else {
      Promise.all([
        apiRequest<ComplaintRow[]>('/complaints', { headers }),
        apiRequest<UserOption[]>('/users?status=active', { headers }),
      ])
        .then(([cList, uList]) => {
          if (!active) return;
          setRows(cList);
          setUsers(uList);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load complaints.',
          );
          setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, []);

  async function handleQuickUpdate(
    id: number,
    patch: Partial<{
      status: ComplaintStatus;
      priority: ComplaintPriority;
      assignedTo: number | null;
      resolution: string | null;
    }>,
  ) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<ComplaintRow>(`/complaints/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(patch),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update complaint.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: ComplaintRow) {
    const confirmed = window.confirm(`Delete complaint #${row.id} "${row.title}"?`);
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/complaints/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete complaint.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !description.trim()) {
      setFormError('Title and description are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || 'general',
        priority,
      };
      if (isSuperAdmin && selectedSocietyId) {
        payload.societyId = Number(selectedSocietyId);
      }

      const created = await apiRequest<ComplaintRow>('/complaints', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(payload),
      });
      setRows((prev) => [created, ...prev]);
      setCreateOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to submit complaint.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openManageModal(row: ComplaintRow) {
    setManageRow(row);
    setAssignedTo(row.assignee ? String(row.assignee.id) : '');
    setResolution(row.resolution ?? '');
  }

  async function handleSaveManage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!manageRow) return;
    await handleQuickUpdate(manageRow.id, {
      assignedTo: assignedTo ? Number(assignedTo) : null,
      resolution: resolution.trim() || null,
    });
    setManageRow(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Complaints</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track, assign, and resolve resident maintenance and society issues.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setTitle('');
            setDescription('');
            setCategory('maintenance');
            setPriority('normal');
            setCreateOpen(true);
          }}
          disabled={isSuperAdmin && !selectedSocietyId}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d655f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="fi fi-rr-plus text-xs leading-none" />
          New Complaint
        </button>
      </div>

      {/* Filters */}
      <TableFilterBar
        searchLabel="Search Complaint"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search title, category, reporter..."
        hasFilters={Boolean(search.trim() || filterStatus || filterPriority)}
        onReset={() => {
          setSearch('');
          setFilterStatus('');
          setFilterPriority('');
          table.setPage(1);
        }}
        fields={[
          ...(isSuperAdmin
            ? [
                {
                  label: 'Society',
                  control: (
                    <select
                      value={selectedSocietyId}
                      onChange={(e) => {
                        const next = e.target.value;
                        setSelectedSocietyId(next);
                        void loadSocietyData(next);
                      }}
                      className={FILTER_SELECT_CLASS}
                    >
                      {societies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  ),
                },
              ]
            : []),
          {
            label: 'Status',
            control: (
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Priority',
            control: (
              <select
                value={filterPriority}
                onChange={(e) => {
                  setFilterPriority(e.target.value);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Priorities</option>
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p} value={p} className="capitalize">
                    {p}
                  </option>
                ))}
              </select>
            ),
          },
        ]}
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="max-h-[60vh] overflow-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <SortableHeader label="ID" sortKey="id" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Complaint" sortKey="title" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Category" sortKey="category" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Priority" sortKey="priority" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Assignee</th>
                <SortableHeader label="Created" sortKey="createdAt" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading complaints…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No complaints found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      #{row.id}
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {row.description}
                      </div>
                      {row.reporter && (
                        <div className="text-[11px] text-slate-400">
                          By {row.reporter.name}
                          {row.unit ? ` • ${row.unit.unitNumber}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {row.category}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.priority}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleQuickUpdate(row.id, {
                            priority: e.target.value as ComplaintPriority,
                          })
                        }
                        className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${PRIORITY_BADGE[row.priority]}`}
                      >
                        {PRIORITY_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleQuickUpdate(row.id, {
                            status: e.target.value as ComplaintStatus,
                          })
                        }
                        className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE[row.status]}`}
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {row.assignee ? (
                        row.assignee.name
                      ) : (
                        <span className="text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => openManageModal(row)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
                        >
                          <i className="fi fi-rr-edit text-xs leading-none" />
                          Manage
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={savingId === row.id}
                            onClick={() => void handleDelete(row)}
                            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            <i className="fi fi-rr-trash text-xs leading-none" />
                            Delete
                          </button>
                        )}
                      </div>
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

      {/* Create Complaint Modal */}
      {createOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Submit Complaint
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <i className="fi fi-rr-cross-small text-base leading-none" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Lift not working in Tower A"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe the issue..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Category
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="maintenance, plumbing, security..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as ComplaintPriority)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      {PRIORITY_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {submitting ? 'Submitting…' : 'Submit Complaint'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* Manage / Assign / Resolution Modal */}
      {manageRow &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Manage #{manageRow.id}
                </h2>
                <button
                  type="button"
                  onClick={() => setManageRow(null)}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <i className="fi fi-rr-cross-small text-base leading-none" />
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500">{manageRow.title}</p>

              <form onSubmit={handleSaveManage} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assign To
                  </label>
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} — {u.role.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Resolution Notes
                  </label>
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                    placeholder="Add resolution details or action taken..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setManageRow(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingId === manageRow.id}
                    className="rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {savingId === manageRow.id ? 'Saving…' : 'Save'}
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
