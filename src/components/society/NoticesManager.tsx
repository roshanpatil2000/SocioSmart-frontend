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

type NoticePriority = 'low' | 'normal' | 'high' | 'urgent';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface BuildingOption {
  id: number;
  name: string;
}

interface NoticeRow {
  id: number;
  societyId: number;
  buildingId: number | null;
  title: string;
  content: string;
  priority: NoticePriority;
  isPinned: boolean;
  publishedAt: string;
  expiresAt: string | null;
  building?: { id: number; name: string } | null;
  author?: { id: number; name: string; role: { displayName: string } } | null;
}

const PRIORITY_OPTIONS: NoticePriority[] = ['low', 'normal', 'high', 'urgent'];

const PRIORITY_BADGE: Record<NoticePriority, string> = {
  low: 'bg-slate-200 text-slate-700',
  normal: 'bg-blue-100 text-blue-800',
  high: 'bg-amber-100 text-amber-800',
  urgent: 'bg-red-100 text-red-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function NoticesManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [filterPriority, setFilterPriority] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<NoticeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<NoticeRow | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [priority, setPriority] = useState<NoticePriority>('normal');
  const [isPinned, setIsPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterPriority && r.priority !== filterPriority) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.content.toLowerCase().includes(q) ||
        (r.building?.name ?? 'all blocks').toLowerCase().includes(q) ||
        (r.author?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterPriority, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: NoticeRow,
        key: 'title' | 'scope' | 'priority' | 'isPinned' | 'publishedAt',
      ) => {
        if (key === 'scope') return row.building?.name ?? 'All Blocks';
        if (key === 'isPinned') return row.isPinned ? 1 : 0;
        return row[key];
      },
      [],
    ),
    { key: 'publishedAt', direction: 'desc' },
  );

  const loadSocietyData = useCallback(async (socId: string) => {
    if (!socId) {
      setBuildings([]);
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [bList, nList] = await Promise.all([
        apiRequest<BuildingOption[]>(`/buildings?societyId=${socId}`, {
          headers,
        }),
        apiRequest<NoticeRow[]>(`/notices?societyId=${socId}`, { headers }),
      ]);
      setBuildings(bList);
      setRows(nList);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load notices.',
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

    if (user.role === ROLES.SUPER_ADMIN) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
          const [bList, nList] = await Promise.all([
            apiRequest<BuildingOption[]>(`/buildings?societyId=${firstSocId}`, {
              headers,
            }),
            apiRequest<NoticeRow[]>(`/notices?societyId=${firstSocId}`, {
              headers,
            }),
          ]);
          if (!active) return;
          setBuildings(bList);
          setRows(nList);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError ? err.message : 'Failed to load notices.',
          );
          setLoading(false);
        });
    } else {
      Promise.all([
        apiRequest<BuildingOption[]>('/buildings', { headers }),
        apiRequest<NoticeRow[]>('/notices', { headers }),
      ])
        .then(([bList, nList]) => {
          if (!active) return;
          setBuildings(bList);
          setRows(nList);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError ? err.message : 'Failed to load notices.',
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
    patch: Partial<{ priority: NoticePriority; isPinned: boolean }>,
  ) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<NoticeRow>(`/notices/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(patch),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update notice.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: NoticeRow) {
    const confirmed = window.confirm(`Delete notice "${row.title}"?`);
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/notices/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete notice.',
      );
    } finally {
      setSavingId(null);
    }
  }

  function openCreateModal() {
    setEditingRow(null);
    setFormError(null);
    setTitle('');
    setContent('');
    setBuildingId('');
    setPriority('normal');
    setIsPinned(false);
    setExpiresAt('');
    setModalOpen(true);
  }

  function openEditModal(row: NoticeRow) {
    setEditingRow(row);
    setFormError(null);
    setTitle(row.title);
    setContent(row.content);
    setBuildingId(row.buildingId ? String(row.buildingId) : '');
    setPriority(row.priority);
    setIsPinned(row.isPinned);
    setExpiresAt(row.expiresAt ? row.expiresAt.slice(0, 10) : '');
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!title.trim() || !content.trim()) {
      setFormError('Title and content are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim(),
        content: content.trim(),
        buildingId: buildingId ? Number(buildingId) : null,
        priority,
        isPinned,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59.000Z`).toISOString() : null,
      };

      if (editingRow) {
        const updated = await apiRequest<NoticeRow>(`/notices/${editingRow.id}`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setRows((prev) =>
          prev.map((r) => (r.id === editingRow.id ? updated : r)),
        );
      } else {
        if (isSuperAdmin && selectedSocietyId) {
          payload.societyId = Number(selectedSocietyId);
        }
        const created = await apiRequest<NoticeRow>('/notices', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setRows((prev) => [created, ...prev]);
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save notice.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notices</h1>
          <p className="mt-1 text-sm text-slate-600">
            Publish society-wide circulars or building-specific announcements.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          disabled={isSuperAdmin && !selectedSocietyId}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d655f] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="fi fi-rr-plus text-xs leading-none" />
          Publish Notice
        </button>
      </div>

      {/* Filters */}
      <TableFilterBar
        searchLabel="Search Notice"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search title, content, author..."
        hasFilters={Boolean(search.trim() || filterPriority)}
        onReset={() => {
          setSearch('');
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
                <SortableHeader label="Notice" sortKey="title" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Scope" sortKey="scope" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Priority" sortKey="priority" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Pinned" sortKey="isPinned" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Published" sortKey="publishedAt" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading notices…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No notices found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {row.content}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.building ? row.building.name : 'All Blocks'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.priority}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleQuickUpdate(row.id, {
                            priority: e.target.value as NoticePriority,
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
                      <button
                        type="button"
                        disabled={savingId === row.id}
                        onClick={() =>
                          void handleQuickUpdate(row.id, {
                            isPinned: !row.isPinned,
                          })
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          row.isPinned
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {row.isPinned ? 'Pinned' : 'No'}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      <div>
                        {new Date(row.publishedAt).toLocaleDateString()}
                      </div>
                      {row.author && (
                        <div className="text-slate-400">{row.author.name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => openEditModal(row)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
                        >
                          <i className="fi fi-rr-edit text-xs leading-none" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => void handleDelete(row)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          <i className="fi fi-rr-trash text-xs leading-none" />
                          Delete
                        </button>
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

      {/* Create / Edit Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingRow ? 'Edit Notice' : 'Publish Notice'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <i className="fi fi-rr-cross-small text-base leading-none" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
                    placeholder="e.g. Water Tank Cleaning Schedule"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Content
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Write the announcement details..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Target Block
                    </label>
                    <select
                      value={buildingId}
                      onChange={(e) => setBuildingId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      <option value="">All Blocks (Society-wide)</option>
                      {buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Priority
                    </label>
                    <select
                      value={priority}
                      onChange={(e) =>
                        setPriority(e.target.value as NoticePriority)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      {PRIORITY_OPTIONS.map((p) => (
                        <option key={p} value={p} className="capitalize">
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Expires On (optional)
                    </label>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0f766e] focus:ring-[#0f766e]"
                    />
                    Pin to top
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving…'
                      : editingRow
                        ? 'Save Changes'
                        : 'Publish Notice'}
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
