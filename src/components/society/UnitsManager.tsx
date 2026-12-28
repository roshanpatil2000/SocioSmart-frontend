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

type UnitStatus = 'vacant' | 'occupied' | 'maintenance';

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

interface UnitRow {
  id: number;
  buildingId: number;
  wingId: number | null;
  unitNumber: string;
  floor: number;
  type: string;
  squareFeet: number | null;
  monthlyMaintenance: string | number;
  status: UnitStatus;
  wing?: { id: number; name: string } | null;
}

const STATUS_OPTIONS: UnitStatus[] = ['vacant', 'occupied', 'maintenance'];

const STATUS_BADGE: Record<UnitStatus, string> = {
  vacant: 'bg-slate-200 text-slate-700',
  occupied: 'bg-green-100 text-green-800',
  maintenance: 'bg-amber-100 text-amber-800',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function UnitsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [wings, setWings] = useState<WingOption[]>([]);
  const [selectedWingId, setSelectedWingId] = useState('');
  const [rows, setRows] = useState<UnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<UnitRow | null>(null);
  const [unitNumber, setUnitNumber] = useState('');
  const [wingId, setWingId] = useState('');
  const [floor, setFloor] = useState('1');
  const [type, setType] = useState('2BHK');
  const [squareFeet, setSquareFeet] = useState('');
  const [monthlyMaintenance, setMonthlyMaintenance] = useState('0');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | UnitStatus>('all');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.unitNumber.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        (r.wing?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, statusFilter]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: UnitRow,
        key:
          | 'unitNumber'
          | 'floor'
          | 'wing'
          | 'type'
          | 'squareFeet'
          | 'monthlyMaintenance'
          | 'status',
      ) => {
        if (key === 'wing') return row.wing?.name ?? '';
        if (key === 'monthlyMaintenance') return Number(row.monthlyMaintenance);
        if (key === 'squareFeet') return row.squareFeet ?? 0;
        return row[key];
      },
      [],
    ),
    { key: 'floor', direction: 'asc' },
  );

  const loadUnits = useCallback(async (bId: string, wId?: string) => {
    if (!bId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const wingQuery = wId ? `&wingId=${wId}` : '';
      const data = await apiRequest<UnitRow[]>(
        `/units?buildingId=${bId}${wingQuery}`,
        { headers: getAuthHeaders() },
      );
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load units.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWingsAndUnits = useCallback(
    async (bId: string) => {
      setSelectedWingId('');
      if (!bId) {
        setWings([]);
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const headers = getAuthHeaders();
        const [wList, uList] = await Promise.all([
          apiRequest<WingOption[]>(`/wings?buildingId=${bId}`, { headers }),
          apiRequest<UnitRow[]>(`/units?buildingId=${bId}`, { headers }),
        ]);
        setWings(wList);
        setRows(uList);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load units.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadBuildingsForSociety = useCallback(
    async (socId: string) => {
      setLoading(true);
      setError(null);
      try {
        const bList = await apiRequest<BuildingOption[]>(
          `/buildings?societyId=${socId}`,
          { headers: getAuthHeaders() },
        );
        setBuildings(bList);
        const firstBId = bList[0] ? String(bList[0].id) : '';
        setSelectedBuildingId(firstBId);
        await loadWingsAndUnits(firstBId);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load buildings.',
        );
        setLoading(false);
      }
    },
    [loadWingsAndUnits],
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
          const bList = await apiRequest<BuildingOption[]>(
            `/buildings?societyId=${firstSocId}`,
            { headers },
          );
          if (!active) return;
          setBuildings(bList);
          const firstBId = bList[0] ? String(bList[0].id) : '';
          setSelectedBuildingId(firstBId);
          if (!firstBId) {
            setLoading(false);
            return;
          }
          const [wList, uList] = await Promise.all([
            apiRequest<WingOption[]>(`/wings?buildingId=${firstBId}`, {
              headers,
            }),
            apiRequest<UnitRow[]>(`/units?buildingId=${firstBId}`, { headers }),
          ]);
          if (active) {
            setWings(wList);
            setRows(uList);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            setError(
              err instanceof ApiError ? err.message : 'Failed to load data.',
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      apiRequest<BuildingOption[]>('/buildings', { headers })
        .then(async (bList) => {
          if (!active) return;
          setBuildings(bList);
          const firstBId = bList[0] ? String(bList[0].id) : '';
          setSelectedBuildingId(firstBId);
          if (!firstBId) {
            setLoading(false);
            return;
          }
          const [wList, uList] = await Promise.all([
            apiRequest<WingOption[]>(`/wings?buildingId=${firstBId}`, {
              headers,
            }),
            apiRequest<UnitRow[]>(`/units?buildingId=${firstBId}`, { headers }),
          ]);
          if (active) {
            setWings(wList);
            setRows(uList);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            setError(
              err instanceof ApiError ? err.message : 'Failed to load units.',
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, []);

  function openCreateModal() {
    setEditingRow(null);
    setUnitNumber('');
    setWingId(selectedWingId);
    setFloor('1');
    setType('2BHK');
    setSquareFeet('');
    setMonthlyMaintenance('0');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: UnitRow) {
    setEditingRow(row);
    setUnitNumber(row.unitNumber);
    setWingId(row.wingId ? String(row.wingId) : '');
    setFloor(String(row.floor));
    setType(row.type);
    setSquareFeet(row.squareFeet ? String(row.squareFeet) : '');
    setMonthlyMaintenance(String(row.monthlyMaintenance));
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingRow(null);
    setFormError(null);
  }

  async function updateStatus(id: number, status: UnitStatus) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<UnitRow>(`/units/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      setRows((prev) =>
        prev.map((row) => (row.id === id ? { ...row, ...updated } : row)),
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update unit status.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!unitNumber.trim()) {
      setFormError('Unit number is required.');
      return;
    }

    const floorNum = Number(floor);
    if (!Number.isInteger(floorNum) || floorNum < 0) {
      setFormError('Floor must be 0 or greater.');
      return;
    }

    const maintenanceNum = Number(monthlyMaintenance);
    if (Number.isNaN(maintenanceNum) || maintenanceNum < 0) {
      setFormError('Monthly maintenance must be 0 or greater.');
      return;
    }

    setSubmitting(true);
    try {
      const headers = getAuthHeaders();
      if (editingRow) {
        const updated = await apiRequest<UnitRow>(`/units/${editingRow.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            unitNumber: unitNumber.trim(),
            floor: floorNum,
            type: type.trim() || '2BHK',
            ...(squareFeet ? { squareFeet: Number(squareFeet) } : {}),
            monthlyMaintenance: maintenanceNum,
          }),
        });
        setRows((prev) =>
          prev.map((row) =>
            row.id === editingRow.id ? { ...row, ...updated } : row,
          ),
        );
      } else {
        await apiRequest<UnitRow>('/units', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            buildingId: Number(selectedBuildingId),
            ...(wingId ? { wingId: Number(wingId) } : {}),
            unitNumber: unitNumber.trim(),
            floor: floorNum,
            type: type.trim() || '2BHK',
            ...(squareFeet ? { squareFeet: Number(squareFeet) } : {}),
            monthlyMaintenance: maintenanceNum,
          }),
        });
        await loadUnits(selectedBuildingId, selectedWingId || undefined);
      }
      closeModal();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save unit.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Flats / Units
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage flat inventory, floor placement, and maintenance rates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && societies.length > 0 && (
            <select
              value={selectedSocietyId}
              aria-label="Select society"
              onChange={(e) => {
                const nextSocId = e.target.value;
                setSelectedSocietyId(nextSocId);
                void loadBuildingsForSociety(nextSocId);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#0f766e]"
            >
              {societies.map((soc) => (
                <option key={soc.id} value={String(soc.id)}>
                  {soc.name} ({soc.code})
                </option>
              ))}
            </select>
          )}

          {buildings.length > 0 && (
            <select
              value={selectedBuildingId}
              aria-label="Select block"
              onChange={(e) => {
                const nextBId = e.target.value;
                setSelectedBuildingId(nextBId);
                void loadWingsAndUnits(nextBId);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#0f766e]"
            >
              {buildings.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          {wings.length > 0 && (
            <select
              value={selectedWingId}
              aria-label="Filter by wing"
              onChange={(e) => {
                const nextWId = e.target.value;
                setSelectedWingId(nextWId);
                void loadUnits(selectedBuildingId, nextWId || undefined);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#0f766e]"
            >
              <option value="">All Wings</option>
              {wings.map((w) => (
                <option key={w.id} value={String(w.id)}>
                  {w.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            disabled={!selectedBuildingId}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
          >
            <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
            <span>Add Flat</span>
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
        searchLabel="Search Unit"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search unit #, wing, type..."
        hasFilters={Boolean(search.trim() || statusFilter !== 'all')}
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          table.setPage(1);
        }}
        fields={[
          {
            label: 'Status',
            control: (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | UnitStatus);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="all">All Statuses</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="capitalize">
                    {opt}
                  </option>
                ))}
              </select>
            ),
          },
        ]}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Unit #" sortKey="unitNumber" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Floor" sortKey="floor" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Wing" sortKey="wing" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Type" sortKey="type" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Sq. Ft." sortKey="squareFeet" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Maintenance" sortKey="monthlyMaintenance" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading flats...
                  </td>
                </tr>
              ) : buildings.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Create a block first before adding flats.
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No flats found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.unitNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.floor}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.wing?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.type}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.squareFeet ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      ₹ {Number(row.monthlyMaintenance).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void updateStatus(
                            row.id,
                            e.target.value as UnitStatus,
                          )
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
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-edit text-[11px] leading-none"
                        />
                        <span>Edit</span>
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

      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeModal}
          >
            <div
              className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              <h2 className="text-lg font-bold text-slate-900">
                {editingRow ? `Edit ${editingRow.unitNumber}` : 'Add New Flat'}
              </h2>

              {formError && (
                <div
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Unit Number *
                    </label>
                    <input
                      type="text"
                      value={unitNumber}
                      onChange={(e) => setUnitNumber(e.target.value)}
                      placeholder="e.g. A-101"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Floor *
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={floor}
                      onChange={(e) => setFloor(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                </div>

                {!editingRow && wings.length > 0 && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Wing (optional)
                    </label>
                    <select
                      value={wingId}
                      onChange={(e) => setWingId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="">No Wing</option>
                      {wings.map((w) => (
                        <option key={w.id} value={String(w.id)}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Type
                    </label>
                    <input
                      type="text"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                      placeholder="e.g. 2BHK"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Sq. Ft.
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={squareFeet}
                      onChange={(e) => setSquareFeet(e.target.value)}
                      placeholder="e.g. 1050"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Monthly Maintenance (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={monthlyMaintenance}
                    onChange={(e) => setMonthlyMaintenance(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-60"
                  >
                    {submitting
                      ? 'Saving...'
                      : editingRow
                        ? 'Save Changes'
                        : 'Create Flat'}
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
