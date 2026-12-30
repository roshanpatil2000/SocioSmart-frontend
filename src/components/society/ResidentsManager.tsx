'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import {
  FILTER_SELECT_CLASS,
  PaginationBar,
  SortableHeader,
  TableFilterBar,
  useTableSort,
} from '@/components/common/TableControls';
import { Button } from '@/components/ui/button';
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
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  familyCount?: number;
  vehicleCount?: number;
  ownerName?: string | null;
  ownerPhone?: string | null;
  tenantName?: string | null;
  tenantPhone?: string | null;
  tenantEmail?: string | null;
  moveInDate?: string | null;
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
  const [typeFilter, setTypeFilter] = useState<'all' | OccupancyType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ResidentStatus>('all');
  const [viewTarget, setViewTarget] = useState<ResidentRow | null>(null);
  const [editingRow, setEditingRow] = useState<ResidentRow | null>(null);
  const [editBuildingId, setEditBuildingId] = useState('');
  const [editUnitId, setEditUnitId] = useState('');
  const [editOccType, setEditOccType] = useState<OccupancyType>('owner');
  const [editStatus, setEditStatus] = useState<ResidentStatus>('active');
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [familyCount, setFamilyCount] = useState('0');
  const [vehicleCount, setVehicleCount] = useState('0');
  const [moveInDate, setMoveInDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ResidentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [resetTarget, setResetTarget] = useState<ResidentRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  function openResetModal(row: ResidentRow) {
    setResetTarget(row);
    setNewPassword('');
    setConfirmPassword('');
    setResetError(null);
    setResetSuccess(null);
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 6) {
      setResetError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    setResetting(true);
    setResetError(null);
    try {
      await apiRequest(`/users/${resetTarget.userId}/reset-password`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ newPassword }),
      });
      setResetSuccess(`Password updated for ${resetTarget.user.name}.`);
      setTimeout(() => {
        setResetTarget(null);
        setResetSuccess(null);
      }, 1200);
    } catch (err) {
      setResetError(
        err instanceof ApiError ? err.message : 'Failed to reset password.',
      );
    } finally {
      setResetting(false);
    }
  }

  function openEditResident(row: ResidentRow) {
    setEditingRow(row);
    setEditBuildingId(String(row.unit.building.id));
    setEditUnitId(String(row.unitId));
    setEditOccType(row.occupancyType);
    setEditStatus(row.status);
    setEcName(row.emergencyContactName ?? '');
    setEcPhone(row.emergencyContactPhone ?? '');
    setFamilyCount(String(row.familyCount ?? 0));
    setVehicleCount(String(row.vehicleCount ?? 0));
    setMoveInDate(row.moveInDate ? row.moveInDate.slice(0, 10) : '');
    setEditError(null);
  }

  const isEditDirty = editingRow
    ? editOccType !== editingRow.occupancyType ||
      editStatus !== editingRow.status ||
      ecName.trim() !== (editingRow.emergencyContactName ?? '') ||
      ecPhone.trim() !== (editingRow.emergencyContactPhone ?? '') ||
      Number(familyCount || 0) !== (editingRow.familyCount ?? 0) ||
      Number(vehicleCount || 0) !== (editingRow.vehicleCount ?? 0) ||
      moveInDate !== (editingRow.moveInDate ? editingRow.moveInDate.slice(0, 10) : '')
    : false;

  async function handleSaveResidentDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingRow) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await apiRequest<ResidentRow>(
        `/residents/${editingRow.id}`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            occupancyType: editOccType,
            status: editStatus,
            emergencyContactName: ecName.trim() || null,
            emergencyContactPhone: ecPhone.trim() || null,
            familyCount: Math.max(0, Number(familyCount) || 0),
            vehicleCount: Math.max(0, Number(vehicleCount) || 0),
            moveInDate: moveInDate || null,
          }),
        },
      );
      setRows((prev) =>
        prev.map((r) => (r.id === editingRow.id ? { ...r, ...updated } : r)),
      );
      setEditingRow(null);
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : 'Failed to update resident.',
      );
    } finally {
      setSavingEdit(false);
    }
  }

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.occupancyType !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.user.name.toLowerCase().includes(q) ||
        r.user.email.toLowerCase().includes(q) ||
        (r.user.phone ?? '').toLowerCase().includes(q) ||
        r.unit.unitNumber.toLowerCase().includes(q) ||
        r.unit.building.name.toLowerCase().includes(q)
      );
    });
  }, [rows, search, typeFilter, statusFilter]);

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

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await apiRequest(`/residents/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete resident.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  function openLinkModal() {
    setFormError(null);
    setUserIdInput('');
    setOccupancyType('owner');
    setIsPrimary(true);
    setUnitIdInput('');
    setEcName('');
    setEcPhone('');
    setFamilyCount('0');
    setVehicleCount('0');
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
          <h1 className="text-2xl font-bold text-slate-900">
            Society Residents
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Directory of verified flat owners, tenants, and community members.
          </p>
        </div>

        <Button
          onClick={openLinkModal}
          disabled={units.length === 0}
          leftIcon={<i className="fi fi-rr-plus text-xs leading-none" />}
        >
          Register Resident
        </Button>
      </div>

      {/* Filters */}
      <TableFilterBar
        searchLabel="Search Resident"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search by name, mobile, email or flat..."
        hasFilters={Boolean(
          search.trim() ||
            selectedBuildingId ||
            typeFilter !== 'all' ||
            statusFilter !== 'all',
        )}
        onReset={() => {
          setSearch('');
          setTypeFilter('all');
          setStatusFilter('all');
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
            label: 'Block',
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
          {
            label: 'Resident Type',
            control: (
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as 'all' | OccupancyType);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="all">All Types</option>
                <option value="owner">Owner</option>
                <option value="tenant">Tenant</option>
              </select>
            ),
          },
          {
            label: 'Status',
            control: (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | ResidentStatus);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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
                <SortableHeader label="Resident Name" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Flat / Block" sortKey="unit" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Type" sortKey="occupancyType" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Contact Phone</th>
                <th className="px-4 py-3">Emergency Contact</th>
                <th className="px-4 py-3">Family &amp; Vehicles</th>
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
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
                    Loading residents…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No residents found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.user.name}
                      </div>
                      <a
                        href={`mailto:${row.user.email}`}
                        className="text-xs text-slate-500 hover:text-[#14b8a6] hover:underline"
                      >
                        {row.user.email}
                      </a>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#14b8a6]">
                        {row.unit.unitNumber}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.unit.building.name}
                        {row.unit.wing ? ` • ${row.unit.wing.name}` : ''} •{' '}
                        {row.unit.floor === 0
                          ? 'Ground Floor'
                          : `Floor ${row.unit.floor}`}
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
                        <option value="owner">Owner</option>
                        <option value="tenant">Tenant</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.user.phone ? (
                        <a
                          href={`tel:${row.user.phone}`}
                          className="hover:text-[#14b8a6] hover:underline"
                        >
                          {row.user.phone}
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {row.emergencyContactName || row.emergencyContactPhone ? (
                        <div>
                          <div className="font-semibold text-slate-900">
                            {row.emergencyContactName || '—'}
                          </div>
                          <div className="text-slate-500">
                            {row.emergencyContactPhone || '—'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {row.familyCount ?? 0}
                      </span>{' '}
                      Family •{' '}
                      <span className="font-semibold text-slate-900">
                        {row.vehicleCount ?? 0}
                      </span>{' '}
                      Vehicles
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
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="icon"
                          aria-label={`View ${row.user.name}`}
                          onClick={() => setViewTarget(row)}
                        >
                          <i className="fi fi-rr-eye text-xs leading-none" />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon"
                          aria-label={`Edit ${row.user.name}`}
                          onClick={() => openEditResident(row)}
                        >
                          <i className="fi fi-rr-edit text-xs leading-none" />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon"
                          aria-label={`Reset password for ${row.user.name}`}
                          onClick={() => openResetModal(row)}
                        >
                          <i className="fi fi-rr-lock text-xs leading-none" />
                        </Button>
                        <Button
                          variant="danger"
                          size="icon"
                          aria-label={`Remove ${row.user.name}`}
                          disabled={savingId === row.id}
                          onClick={() => setDeleteTarget(row)}
                        >
                          <i className="fi fi-rr-trash text-xs leading-none" />
                        </Button>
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Resident"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.user.name} from unit ${deleteTarget.unit.unitNumber}?`
            : ''
        }
        confirmLabel="Remove"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {resetTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={() => setResetTarget(null)}
          >
            <div
              className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <i className="fi fi-rr-cross-small text-base leading-none" />
              </button>
              <h2 className="text-lg font-bold text-slate-900">
                Reset Member Password
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Set a new temporary password for member{' '}
                <span className="font-semibold text-slate-900">
                  {resetTarget.user.name}
                </span>
                . Existing passwords are never displayed.
              </p>

              {resetError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {resetError}
                </div>
              )}
              {resetSuccess && (
                <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  {resetSuccess}
                </div>
              )}

              <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    New Password *
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setResetTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={resetting}
                    disabled={
                      resetting ||
                      newPassword.length < 6 ||
                      newPassword !== confirmPassword
                    }
                  >
                    Reset Password
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {viewTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={() => setViewTarget(null)}
          >
            <div
              className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <i className="fi fi-rr-cross-small text-base leading-none" />
              </button>
              <span className="inline-block rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold text-[#14b8a6]">
                {viewTarget.unit.building.name}
                {viewTarget.unit.wing ? ` • ${viewTarget.unit.wing.name}` : ''} •{' '}
                {viewTarget.unit.floor === 0
                  ? 'Ground Floor'
                  : `Floor ${viewTarget.unit.floor}`}{' '}
                • {viewTarget.unit.unitNumber} [{viewTarget.unit.type}]
              </span>
              <h2 className="mt-1.5 text-xl font-bold text-slate-900">
                {viewTarget.user.name}
              </h2>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-slate-500">Occupancy Type</p>
                  <p className="mt-0.5 text-sm font-bold uppercase text-[#14b8a6]">
                    {viewTarget.occupancyType}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Move-in Date</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {viewTarget.moveInDate
                      ? viewTarget.moveInDate.slice(0, 10)
                      : '—'}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-b border-slate-200 pb-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-500">Mobile Number:</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {viewTarget.user.phone || '—'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">Emergency Contact:</p>
                  <p className="mt-0.5 font-medium text-slate-900">
                    {viewTarget.emergencyContactName && viewTarget.emergencyContactPhone
                      ? `${viewTarget.emergencyContactName} (${viewTarget.emergencyContactPhone})`
                      : viewTarget.emergencyContactName ||
                        viewTarget.emergencyContactPhone ||
                        '—'}
                  </p>
                </div>
              </div>

              <div className="mt-3 text-xs">
                <p className="font-semibold text-slate-500">Email Address:</p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {viewTarget.user.email}
                </p>
              </div>

              {(() => {
                const counterpartType =
                  viewTarget.occupancyType === 'tenant' ? 'owner' : 'tenant';
                const counterpart = rows.find(
                  (r) =>
                    r.id !== viewTarget.id &&
                    r.unitId === viewTarget.unitId &&
                    r.occupancyType === counterpartType,
                );
                const ownerName =
                  viewTarget.ownerName ||
                  (viewTarget.occupancyType === 'tenant'
                    ? counterpart?.user.name
                    : viewTarget.user.name);
                const ownerPhone =
                  viewTarget.ownerPhone ||
                  (viewTarget.occupancyType === 'tenant'
                    ? counterpart?.user.phone
                    : viewTarget.user.phone);
                const tenantName =
                  viewTarget.tenantName ||
                  (viewTarget.occupancyType === 'tenant'
                    ? viewTarget.user.name
                    : counterpart?.user.name);
                const tenantPhone =
                  viewTarget.tenantPhone ||
                  (viewTarget.occupancyType === 'tenant'
                    ? viewTarget.user.phone
                    : counterpart?.user.phone);
                const tenantEmail =
                  viewTarget.tenantEmail ||
                  (viewTarget.occupancyType === 'tenant'
                    ? viewTarget.user.email
                    : counterpart?.user.email);

                if (
                  viewTarget.occupancyType !== 'tenant' &&
                  !tenantName &&
                  !tenantPhone &&
                  !tenantEmail
                ) {
                  return null;
                }

                return (
                  <div className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-bold uppercase tracking-wide text-[#14b8a6]">
                        Owner Details
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-slate-500">Owner Name</p>
                          <p className="font-semibold text-slate-900">
                            {ownerName || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Owner Phone</p>
                          <p className="font-semibold text-slate-900">
                            {ownerPhone || '—'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="border-t border-slate-200 pt-2.5">
                      <p className="font-bold uppercase tracking-wide text-[#14b8a6]">
                        Tenant Details
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-slate-500">Tenant Name</p>
                          <p className="font-semibold text-slate-900">
                            {tenantName || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Tenant Phone</p>
                          <p className="font-semibold text-slate-900">
                            {tenantPhone || '—'}
                          </p>
                        </div>
                      </div>
                      <div className="mt-1.5">
                        <p className="text-slate-500">Tenant Email</p>
                        <p className="font-semibold text-slate-900">
                          {tenantEmail || '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-slate-500">Family Members Mapped</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {viewTarget.familyCount ?? 0} Members
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Vehicles Registered</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {viewTarget.vehicleCount ?? 0} Vehicles
                  </p>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <Button variant="secondary" onClick={() => setViewTarget(null)}>
                  Close
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {editingRow &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={() => setEditingRow(null)}
          >
            <form
              onSubmit={handleSaveResidentDetails}
              className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 border-b border-slate-200 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  aria-label="Close modal"
                  className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <i className="fi fi-rr-cross-small text-base leading-none" />
                </button>
                <h2 className="text-lg font-bold text-slate-900">
                  Edit Resident Profile
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {editingRow.unit.building.name}
                  {editingRow.unit.wing ? ` (${editingRow.unit.wing.name})` : ''} •{' '}
                  {editingRow.unit.unitNumber}{' '}
                  <span className="ml-1 inline-block rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                    {editingRow.unit.type}
                  </span>
                </p>
                {editError && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {editError}
                  </div>
                )}
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Select Block *
                  </label>
                  <select
                    value={editBuildingId}
                    onChange={(e) => {
                      setEditBuildingId(e.target.value);
                      const firstUnit = units.find(
                        (u) => String(u.building.id) === e.target.value,
                      );
                      setEditUnitId(firstUnit ? String(firstUnit.id) : '');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assign Flat / Unit *
                  </label>
                  <select
                    value={editUnitId}
                    onChange={(e) => setEditUnitId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    {units
                      .filter((u) => String(u.building.id) === editBuildingId)
                      .map((u) => (
                        <option key={u.id} value={String(u.id)}>
                          {u.unitNumber} — {u.building.name}
                          {u.wing ? ` (${u.wing.name})` : ''} • Floor {u.floor}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={editingRow.user.name}
                      disabled
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Resident Type *
                    </label>
                    <select
                      value={editOccType}
                      onChange={(e) =>
                        setEditOccType(e.target.value as OccupancyType)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="owner">Owner</option>
                      <option value="tenant">Tenant</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={editingRow.user.phone || '—'}
                      disabled
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="text"
                      value={editingRow.user.email}
                      disabled
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                    />
                  </div>
                </div>

                {editOccType === 'tenant' && (() => {
                  const linkedOwner = rows.find(
                    (r) =>
                      r.id !== editingRow.id &&
                      r.unitId === editingRow.unitId &&
                      r.occupancyType === 'owner',
                  );
                  return (
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#14b8a6]">
                        Owner &amp; Tenant Details
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Owner Name
                          </label>
                          <input
                            type="text"
                            defaultValue={linkedOwner?.user.name ?? ''}
                            placeholder="Owner full name"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Owner Phone
                          </label>
                          <input
                            type="text"
                            defaultValue={linkedOwner?.user.phone ?? ''}
                            placeholder="Owner phone number"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Tenant Name
                          </label>
                          <input
                            type="text"
                            defaultValue={editingRow.user.name}
                            placeholder="Tenant full name"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            Tenant Phone
                          </label>
                          <input
                            type="text"
                            defaultValue={editingRow.user.phone ?? ''}
                            placeholder="Tenant phone number"
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenant Email
                        </label>
                        <input
                          type="email"
                          defaultValue={editingRow.user.email}
                          placeholder="Tenant email address"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                        />
                      </div>
                    </div>
                  );
                })()}

                {occupancyType === 'tenant' && (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#14b8a6]">
                      Tenant Details
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenant Name
                        </label>
                        <input
                          type="text"
                          placeholder="Tenant full name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenant Phone
                        </label>
                        <input
                          type="text"
                          placeholder="Tenant phone number"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tenant Email
                      </label>
                      <input
                        type="email"
                        placeholder="Tenant email address"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Move-in Date
                  </label>
                  <input
                    type="date"
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Family Members Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={familyCount}
                      onChange={(e) => setFamilyCount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Vehicles Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={vehicleCount}
                      onChange={(e) => setVehicleCount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Emergency Contact Name
                    </label>
                    <input
                      type="text"
                      value={ecName}
                      onChange={(e) => setEcName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="text"
                      value={ecPhone}
                      onChange={(e) => setEcPhone(e.target.value)}
                      placeholder="e.g. +91 98200 12345"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as ResidentStatus)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-6 py-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingRow(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={savingEdit}
                    disabled={savingEdit || !isEditDirty}
                  >
                    Update Resident
                  </Button>
              </div>
            </form>
          </div>,
          document.body,
        )}

      {/* Create Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleCreate}
              className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Register Resident / Flat Occupant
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

              <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Select Block *
                  </label>
                  <select
                    value={selectedBuildingId}
                    onChange={(e) => {
                      const bId = e.target.value;
                      void handleBuildingChange(bId);
                      const firstU = units.find(
                        (u) => !bId || String(u.building.id) === bId,
                      );
                      setUnitIdInput(firstU ? String(firstU.id) : '');
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">-- Choose Block First --</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Assign Flat / Unit *
                  </label>
                  <select
                    value={unitIdInput}
                    onChange={(e) => setUnitIdInput(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">-- Select Flat / Unit --</option>
                    {units
                      .filter(
                        (u) =>
                          !selectedBuildingId ||
                          String(u.building.id) === selectedBuildingId,
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.unitNumber} — {u.building.name}
                          {u.wing ? ` (${u.wing.name})` : ''}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name / User *
                    </label>
                    <select
                      value={userIdInput}
                      onChange={(e) => setUserIdInput(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      {users.length === 0 ? (
                        <option value="">No active users found</option>
                      ) : (
                        <>
                          <option value="">-- Select User --</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} ({u.role.displayName})
                            </option>
                          ))}
                        </>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Resident Type *
                    </label>
                    <select
                      value={occupancyType}
                      onChange={(e) =>
                        setOccupancyType(e.target.value as OccupancyType)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="owner">Owner</option>
                      <option value="tenant">Tenant</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mobile Number *
                    </label>
                    <input
                      type="text"
                      value={
                        users.find((u) => String(u.id) === userIdInput)?.email
                          ? '+91 —'
                          : ''
                      }
                      disabled
                      placeholder="+91 98200 34567"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email Address (Login ID)
                    </label>
                    <input
                      type="text"
                      value={
                        users.find((u) => String(u.id) === userIdInput)?.email ??
                        ''
                      }
                      disabled
                      placeholder="resident@email.com"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                    />
                  </div>
                </div>

                {occupancyType === 'tenant' && (
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#14b8a6]">
                      Tenant Details
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenant Name
                        </label>
                        <input
                          type="text"
                          placeholder="Tenant full name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Tenant Phone
                        </label>
                        <input
                          type="text"
                          placeholder="Tenant phone number"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tenant Email
                      </label>
                      <input
                        type="email"
                        placeholder="Tenant email address"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Move-in Date
                  </label>
                  <input
                    type="date"
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Family Members Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={familyCount}
                      onChange={(e) => setFamilyCount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Vehicles Count
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={vehicleCount}
                      onChange={(e) => setVehicleCount(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Emergency Contact Name
                    </label>
                    <input
                      type="text"
                      value={ecName}
                      onChange={(e) => setEcName(e.target.value)}
                      placeholder="e.g. Radhika Singhania"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Emergency Contact Phone
                    </label>
                    <input
                      type="text"
                      value={ecPhone}
                      onChange={(e) => setEcPhone(e.target.value)}
                      placeholder="+91 98200 34568"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-6 py-3">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={submitting}
                    disabled={submitting || !unitIdInput || !userIdInput}
                  >
                    Save Resident
                  </Button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </div>
  );
}
