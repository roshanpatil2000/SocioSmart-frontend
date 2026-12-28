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

type OccupancyType = 'owner' | 'tenant';
type ResidentStatus = 'active' | 'inactive';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface BuildingOption {
  id: number;
  name: string;
}

interface UnitOption {
  id: number;
  unitNumber: string;
  floor: number;
  building: { id: number; name: string };
  wing?: { id: number; name: string } | null;
}

interface UserOption {
  id: number;
  name: string;
  email: string;
  role: { name: string; displayName: string };
}

interface ResidentRow {
  id: number;
  societyId: number;
  userId: number;
  unitId: number;
  occupancyType: OccupancyType;
  isPrimary: boolean;
  status: ResidentStatus;
  user: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    role: { name: string; displayName: string };
  };
  unit: {
    id: number;
    unitNumber: string;
    floor: number;
    type: string;
    status: string;
    building: { id: number; name: string };
    wing?: { id: number; name: string } | null;
  };
}

const OCCUPANCY_BADGE: Record<OccupancyType, string> = {
  owner: 'bg-blue-100 text-blue-800',
  tenant: 'bg-purple-100 text-purple-800',
};

const STATUS_BADGE: Record<ResidentStatus, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-slate-200 text-slate-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function ResidentsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [rows, setRows] = useState<ResidentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [userIdInput, setUserIdInput] = useState('');
  const [unitIdInput, setUnitIdInput] = useState('');
  const [occupancyType, setOccupancyType] = useState<OccupancyType>('owner');
  const [isPrimary, setIsPrimary] = useState(true);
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
        r.unit.unitNumber.toLowerCase().includes(q) ||
        r.unit.building.name.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: ResidentRow,
        key: 'name' | 'role' | 'unit' | 'occupancyType' | 'isPrimary' | 'status',
      ) => {
        if (key === 'name') return row.user.name;
        if (key === 'role') return row.user.role.displayName;
        if (key === 'unit') return row.unit.unitNumber;
        if (key === 'isPrimary') return row.isPrimary ? 1 : 0;
        return row[key];
      },
      [],
    ),
    { key: 'name', direction: 'asc' },
  );

  const fetchUnitsForBuildings = useCallback(async (bList: BuildingOption[]) => {
    const headers = getAuthHeaders();
    const results = await Promise.all(
      bList.map((b) =>
        apiRequest<UnitOption[]>(`/units?buildingId=${b.id}`, { headers }),
      ),
    );
    return results.flat();
  }, []);

  const loadResidents = useCallback(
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
        const data = await apiRequest<ResidentRow[]>(`/residents${query}`, {
          headers: getAuthHeaders(),
        });
        setRows(data);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load residents.',
        );
      } finally {
        setLoading(false);
      }
    },
    [isSuperAdmin],
  );

  const loadSocietyContext = useCallback(
    async (socId: string) => {
      setSelectedBuildingId('');
      if (!socId) {
        setBuildings([]);
        setUnits([]);
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const headers = getAuthHeaders();
        const [bList, rList, uOptions] = await Promise.all([
          apiRequest<BuildingOption[]>(`/buildings?societyId=${socId}`, {
            headers,
          }),
          apiRequest<ResidentRow[]>(`/residents?societyId=${socId}`, {
            headers,
          }),
          apiRequest<UserOption[]>(`/users?societyId=${socId}&status=active`, {
            headers,
          }),
        ]);
        setBuildings(bList);
        setRows(rList);
        setUsers(uOptions);
        setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
        const uList = await fetchUnitsForBuildings(bList);
        setUnits(uList);
        setUnitIdInput(uList[0] ? String(uList[0].id) : '');
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load society data.',
        );
      } finally {
        setLoading(false);
      }
    },
    [fetchUnitsForBuildings],
  );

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
          const [bList, rList, uOptions] = await Promise.all([
            apiRequest<BuildingOption[]>(`/buildings?societyId=${firstSocId}`, {
              headers,
            }),
            apiRequest<ResidentRow[]>(`/residents?societyId=${firstSocId}`, {
              headers,
            }),
            apiRequest<UserOption[]>(
              `/users?societyId=${firstSocId}&status=active`,
              { headers },
            ),
          ]);
          if (!active) return;
          setBuildings(bList);
          setRows(rList);
          setUsers(uOptions);
          setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
          const unitResults = await Promise.all(
            bList.map((b) =>
              apiRequest<UnitOption[]>(`/units?buildingId=${b.id}`, {
                headers,
              }),
            ),
          );
          if (!active) return;
          const flatUnits = unitResults.flat();
          setUnits(flatUnits);
          setUnitIdInput(flatUnits[0] ? String(flatUnits[0].id) : '');
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load residents.',
          );
          setLoading(false);
        });
    } else {
      Promise.all([
        apiRequest<BuildingOption[]>('/buildings', { headers }),
        apiRequest<ResidentRow[]>('/residents', { headers }),
        apiRequest<UserOption[]>('/users?status=active', { headers }),
      ])
        .then(async ([bList, rList, uOptions]) => {
          if (!active) return;
          setBuildings(bList);
          setRows(rList);
          setUsers(uOptions);
          setUserIdInput(uOptions[0] ? String(uOptions[0].id) : '');
          const unitResults = await Promise.all(
            bList.map((b) =>
              apiRequest<UnitOption[]>(`/units?buildingId=${b.id}`, {
                headers,
              }),
            ),
          );
          if (!active) return;
          const flatUnits = unitResults.flat();
          setUnits(flatUnits);
          setUnitIdInput(flatUnits[0] ? String(flatUnits[0].id) : '');
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (!active) return;
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load residents.',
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

  async function handleBuildingChange(nextBuildingId: string) {
    setSelectedBuildingId(nextBuildingId);
    await loadResidents(selectedSocietyId, nextBuildingId);
  }

  async function handleUpdate(
    id: number,
    patch: Partial<{
      occupancyType: OccupancyType;
      isPrimary: boolean;
      status: ResidentStatus;
    }>,
  ) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<ResidentRow>(`/residents/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(patch),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update resident.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: ResidentRow) {
    const confirmed = window.confirm(
      `Remove ${row.user.name} from unit ${row.unit.unitNumber}?`,
    );
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/residents/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete resident.',
      );
    } finally {
      setSavingId(null);
    }
  }

  function openLinkModal() {
    setFormError(null);
    setUserIdInput(users[0] ? String(users[0].id) : '');
    setOccupancyType('owner');
    setIsPrimary(true);
    if (!unitIdInput && units[0]) {
      setUnitIdInput(String(units[0].id));
    }
    setModalOpen(true);
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const parsedUserId = Number(userIdInput);
    const parsedUnitId = Number(unitIdInput);
    if (!parsedUserId || parsedUserId < 1) {
      setFormError('Please enter a valid numeric User ID.');
      return;
    }
    if (!parsedUnitId || parsedUnitId < 1) {
      setFormError('Please select a unit.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiRequest<ResidentRow>('/residents', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          userId: parsedUserId,
          unitId: parsedUnitId,
          occupancyType,
          isPrimary,
        }),
      });
      setRows((prev) => [created, ...prev]);
      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to link resident.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Residents</h1>
          <p className="mt-1 text-sm text-slate-600">
            Link society members, committee members, or owners to their units.
          </p>
        </div>

        <button
          type="button"
          onClick={openLinkModal}
          disabled={units.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <i className="fi fi-rr-user-add text-xs leading-none" />
          Link Resident
        </button>
      </div>

      {/* Filters */}
      <TableFilterBar
        searchLabel="Search Resident"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search resident, email, unit..."
        hasFilters={Boolean(search.trim() || selectedBuildingId)}
        onReset={() => {
          setSearch('');
          table.setPage(1);
          void handleBuildingChange('');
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
                onChange={(e) => void handleBuildingChange(e.target.value)}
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
                <SortableHeader label="Resident" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Role" sortKey="role" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Unit" sortKey="unit" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Occupancy" sortKey="occupancyType" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Primary" sortKey="isPrimary" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading residents…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No residents found.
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
                        {row.unit.unitNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.unit.building.name}
                        {row.unit.wing ? ` • ${row.unit.wing.name}` : ''} •
                        Floor {row.unit.floor}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.occupancyType}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleUpdate(row.id, {
                            occupancyType: e.target.value as OccupancyType,
                          })
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${OCCUPANCY_BADGE[row.occupancyType]}`}
                      >
                        <option value="owner">owner</option>
                        <option value="tenant">tenant</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={savingId === row.id}
                        onClick={() =>
                          void handleUpdate(row.id, {
                            isPrimary: !row.isPrimary,
                          })
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          row.isPrimary
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {row.isPrimary ? 'Yes' : 'No'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleUpdate(row.id, {
                            status: e.target.value as ResidentStatus,
                          })
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE[row.status]}`}
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={savingId === row.id}
                        onClick={() => void handleDelete(row)}
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        title="Remove resident link"
                      >
                        <i className="fi fi-rr-trash text-xs leading-none" />
                        Remove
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

      {/* Create Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Link Resident to Unit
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

              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </div>
                )}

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
                    Unit
                  </label>
                  <select
                    value={unitIdInput}
                    onChange={(e) => setUnitIdInput(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unitNumber} — {u.building.name}
                        {u.wing ? ` (${u.wing.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Occupancy Type
                  </label>
                  <select
                    value={occupancyType}
                    onChange={(e) =>
                      setOccupancyType(e.target.value as OccupancyType)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="owner">Owner</option>
                    <option value="tenant">Tenant</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={isPrimary}
                    onChange={(e) => setIsPrimary(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Primary resident for this unit
                </label>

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
                    {submitting ? 'Linking…' : 'Link Resident'}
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
