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

type AssignmentStatus = 'active' | 'inactive';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface BuildingOption {
  id: number;
  name: string;
}

interface WingOption {
  id: number;
  name: string;
}

interface UserOption {
  id: number;
  name: string;
  email: string;
  role: { name: string; displayName: string };
}

interface AssignmentRow {
  id: number;
  societyId: number;
  userId: number;
  buildingId: number;
  wingId: number | null;
  designation: string | null;
  status: AssignmentStatus;
  user: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    role: { name: string; displayName: string };
  };
  building: { id: number; name: string };
  wing?: { id: number; name: string } | null;
}

const STATUS_BADGE: Record<AssignmentStatus, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-slate-200 text-slate-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function ChairmenManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [users, setUsers] = useState<UserOption[]>([]);
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<AssignmentRow | null>(null);
  const [userIdInput, setUserIdInput] = useState('');
  const [formBuildingId, setFormBuildingId] = useState('');
  const [formWings, setFormWings] = useState<WingOption[]>([]);
  const [formWingId, setFormWingId] = useState('');
  const [designation, setDesignation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.user.name.toLowerCase().includes(q) ||
        r.user.email.toLowerCase().includes(q) ||
        r.building.name.toLowerCase().includes(q) ||
        (r.wing?.name ?? '').toLowerCase().includes(q) ||
        (r.designation ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: AssignmentRow,
        key: 'name' | 'role' | 'scope' | 'designation' | 'status',
      ) => {
        if (key === 'name') return row.user.name;
        if (key === 'role') return row.user.role.displayName;
        if (key === 'scope') return `${row.building.name} ${row.wing?.name ?? ''}`;
        if (key === 'designation') return row.designation ?? '';
        return row.status;
      },
      [],
    ),
    { key: 'scope', direction: 'asc' },
  );

  const loadWingsForBuilding = useCallback(async (bId: string) => {
    if (!bId) {
      setFormWings([]);
      return;
    }
    try {
      const wList = await apiRequest<WingOption[]>(`/wings?buildingId=${bId}`, {
        headers: getAuthHeaders(),
      });
      setFormWings(wList);
    } catch {
      setFormWings([]);
    }
  }, []);

  const loadAssignments = useCallback(
    async (socId: string, bId?: string) => {
      if (isSuperAdmin && !socId) {
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (socId) params.set('societyId', socId);
        if (bId) params.set('buildingId', bId);
        const query = params.toString() ? `?${params.toString()}` : '';
        const data = await apiRequest<AssignmentRow[]>(
          `/building-assignments${query}`,
          { headers: getAuthHeaders() },
        );
        setRows(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load assignments.',
        );
      } finally {
        setLoading(false);
      }
    },
    [isSuperAdmin],
  );

  const loadSocietyContext = useCallback(async (socId: string) => {
    setSelectedBuildingId('');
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
      const [bList, aList, uOptions] = await Promise.all([
        apiRequest<BuildingOption[]>(`/buildings?societyId=${socId}`, {
          headers,
        }),
        apiRequest<AssignmentRow[]>(
          `/building-assignments?societyId=${socId}`,
          { headers },
        ),
        apiRequest<UserOption[]>(`/users?societyId=${socId}&status=active`, {
          headers,
        }),
      ]);
      setBuildings(bList);
      setRows(aList);
      setUsers(uOptions);
      setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
      setFormBuildingId(bList[0] ? String(bList[0].id) : '');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load society data.',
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
          const [bList, aList, uOptions] = await Promise.all([
            apiRequest<BuildingOption[]>(`/buildings?societyId=${firstSocId}`, {
              headers,
            }),
            apiRequest<AssignmentRow[]>(
              `/building-assignments?societyId=${firstSocId}`,
              { headers },
            ),
            apiRequest<UserOption[]>(
              `/users?societyId=${firstSocId}&status=active`,
              { headers },
            ),
          ]);
          if (!active) return;
          setBuildings(bList);
          setRows(aList);
          setUsers(uOptions);
          setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
          setFormBuildingId(bList[0] ? String(bList[0].id) : '');
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load assignments.',
          );
          setLoading(false);
        });
    } else {
      Promise.all([
        apiRequest<BuildingOption[]>('/buildings', { headers }),
        apiRequest<AssignmentRow[]>('/building-assignments', { headers }),
        apiRequest<UserOption[]>('/users?status=active', { headers }),
      ])
        .then(([bList, aList, uOptions]) => {
          if (!active) return;
          setBuildings(bList);
          setRows(aList);
          setUsers(uOptions);
          setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
          setFormBuildingId(bList[0] ? String(bList[0].id) : '');
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load assignments.',
          );
          setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, []);

  async function handleSocietyChange(nextSocId: string) {
    setSelectedSocietyId(nextSocId);
    await loadSocietyContext(nextSocId);
  }

  async function handleBuildingFilterChange(nextBuildingId: string) {
    setSelectedBuildingId(nextBuildingId);
    await loadAssignments(selectedSocietyId, nextBuildingId);
  }

  async function handleStatusChange(id: number, status: AssignmentStatus) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<AssignmentRow>(
        `/building-assignments/${id}`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify({ status }),
        },
      );
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update assignment.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: AssignmentRow) {
    const scope = row.wing
      ? `${row.building.name} (${row.wing.name})`
      : `${row.building.name} (entire building)`;
    const confirmed = window.confirm(
      `Remove ${row.user.name} from ${scope}?`,
    );
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/building-assignments/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete assignment.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function openCreateModal() {
    setEditingRow(null);
    setFormError(null);
    setUserIdInput(users[0] ? String(users[0].id) : '');
    setDesignation('');
    setFormWingId('');
    const initialBId = selectedBuildingId || (buildings[0] ? String(buildings[0].id) : '');
    setFormBuildingId(initialBId);
    setModalOpen(true);
    await loadWingsForBuilding(initialBId);
  }

  async function openEditModal(row: AssignmentRow) {
    setEditingRow(row);
    setFormError(null);
    setUserIdInput(String(row.userId));
    setFormBuildingId(String(row.buildingId));
    setFormWingId(row.wingId ? String(row.wingId) : '');
    setDesignation(row.designation ?? '');
    setModalOpen(true);
    await loadWingsForBuilding(String(row.buildingId));
  }

  async function handleFormBuildingChange(nextBId: string) {
    setFormBuildingId(nextBId);
    setFormWingId('');
    await loadWingsForBuilding(nextBId);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (editingRow) {
        const updated = await apiRequest<AssignmentRow>(
          `/building-assignments/${editingRow.id}`,
          {
            method: 'PATCH',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              wingId: formWingId ? Number(formWingId) : null,
              designation: designation.trim(),
            }),
          },
        );
        setRows((prev) =>
          prev.map((r) => (r.id === editingRow.id ? updated : r)),
        );
      } else {
        const parsedUserId = Number(userIdInput);
        const parsedBuildingId = Number(formBuildingId);
        if (!parsedUserId || parsedUserId < 1) {
          setFormError('Please enter a valid numeric User ID.');
          setSubmitting(false);
          return;
        }
        if (!parsedBuildingId || parsedBuildingId < 1) {
          setFormError('Please select a building.');
          setSubmitting(false);
          return;
        }

        const created = await apiRequest<AssignmentRow>(
          '/building-assignments',
          {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              userId: parsedUserId,
              buildingId: parsedBuildingId,
              ...(formWingId ? { wingId: Number(formWingId) } : { wingId: null }),
              ...(designation.trim() ? { designation: designation.trim() } : {}),
            }),
          },
        );
        setRows((prev) => [created, ...prev]);
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save assignment.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Chairmen &amp; Managers
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Assign managers or chairmen to entire buildings or specific wings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void openCreateModal()}
          disabled={buildings.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="fi fi-rr-user-add text-xs leading-none" />
          Assign Manager
        </button>
      </div>

      {/* Filters */}
      <TableFilterBar
        searchLabel="Search Assignment"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search user, building, wing..."
        hasFilters={Boolean(search.trim() || selectedBuildingId)}
        onReset={() => {
          setSearch('');
          table.setPage(1);
          void handleBuildingFilterChange('');
        }}
        fields={[
          ...(isSuperAdmin
            ? [
                {
                  label: 'Society',
                  control: (
                    <select
                      value={selectedSocietyId}
                      onChange={(e) => void handleSocietyChange(e.target.value)}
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
            label: 'Building',
            control: (
              <select
                value={selectedBuildingId}
                onChange={(e) => void handleBuildingFilterChange(e.target.value)}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Buildings</option>
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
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
                <SortableHeader label="User" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Role" sortKey="role" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Scope" sortKey="scope" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Designation" sortKey="designation" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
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
                    Loading assignments…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No building or wing assignments found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.user.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.user.email}
                        {row.user.phone ? ` • ${row.user.phone}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.user.role.displayName}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.building.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.wing ? row.wing.name : 'Entire building'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.designation || (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            row.id,
                            e.target.value as AssignmentStatus,
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE[row.status]}`}
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => void openEditModal(row)}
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
                          Remove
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
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingRow ? 'Edit Assignment' : 'Assign Manager / Chairman'}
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

                {!editingRow && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        User
                      </label>
                      <select
                        value={userIdInput}
                        onChange={(e) => setUserIdInput(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        {users.length === 0 ? (
                          <option value="">No active users found</option>
                        ) : (
                          users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} — {u.email} ({u.role.displayName})
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Building
                      </label>
                      <select
                        value={formBuildingId}
                        onChange={(e) =>
                          void handleFormBuildingChange(e.target.value)
                        }
                        required
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        {buildings.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Wing Scope
                  </label>
                  <select
                    value={formWingId}
                    onChange={(e) => setFormWingId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="">Entire building</option>
                    {formWings.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Designation (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Chairman, Co-Chairman, Manager"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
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
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving…'
                      : editingRow
                        ? 'Save Changes'
                        : 'Assign Manager'}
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
