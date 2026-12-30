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
  occupancyStatus?: 'owner_occupied' | 'tenant_occupied' | 'vacant';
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
  const [viewTarget, setViewTarget] = useState<UnitRow | null>(null);
  const [residentsByUnitId, setResidentsByUnitId] = useState<
    Record<
      number,
      {
        name: string;
        occupancyType: string;
        phone: string | null;
        email: string | null;
        familyCount: number;
        vehicleCount: number;
      }
    >
  >({});

  useEffect(() => {
    let active = true;
    const socId = selectedSocietyId || getStoredUser()?.societyId;
    if (!socId) return;
    apiRequest<
      {
        unitId: number;
        occupancyType: string;
        status: string;
        familyCount?: number;
        vehicleCount?: number;
        user?: { name: string; phone?: string | null; email?: string | null } | null;
      }[]
    >(`/residents?societyId=${socId}`, { headers: getAuthHeaders() })
      .then((list) => {
        if (!active) return;
        const map: Record<
          number,
          {
            name: string;
            occupancyType: string;
            phone: string | null;
            email: string | null;
            familyCount: number;
            vehicleCount: number;
          }
        > = {};
        for (const r of list) {
          if (!r.user) continue;
          if (!map[r.unitId] || r.status === 'active') {
            map[r.unitId] = {
              name: r.user.name,
              occupancyType: r.occupancyType,
              phone: r.user.phone ?? null,
              email: r.user.email ?? null,
              familyCount: r.familyCount ?? 0,
              vehicleCount: r.vehicleCount ?? 0,
            };
          }
        }
        setResidentsByUnitId(map);
      })
      .catch(() => {
        if (active) setResidentsByUnitId({});
      });
    return () => {
      active = false;
    };
  }, [selectedSocietyId]);

  const viewResident = viewTarget ? (residentsByUnitId[viewTarget.id] ?? null) : null;
  const loadingResident = false;

  function openViewModal(row: UnitRow) {
    setViewTarget(row);
  }
  const [deleteTarget, setDeleteTarget] = useState<UnitRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [formBuildingId, setFormBuildingId] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [wingId, setWingId] = useState('');
  const [floor, setFloor] = useState('1');
  const [type, setType] = useState('2BHK');
  const [squareFeet, setSquareFeet] = useState('');
  const [monthlyMaintenance, setMonthlyMaintenance] = useState('0');
  const [formStatus, setFormStatus] = useState<UnitStatus>('vacant');
  const [formOccupancyStatus, setFormOccupancyStatus] = useState<
    'owner_occupied' | 'tenant_occupied' | 'vacant'
  >('vacant');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'owner_occupied' | 'tenant_occupied' | 'maintenance' | 'vacant'
  >('all');
  const [floorFilter, setFloorFilter] = useState<string>(() =>
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('floor') ?? '')
      : '',
  );

  const floorOptions = useMemo(() => {
    const set = new Set<number>();
    for (const r of rows) set.add(r.floor);
    return Array.from(set).sort((a, b) => a - b);
  }, [rows]);

  const maxFloorByBuilding = useMemo(() => {
    const map: Record<number, number> = {};
    for (const r of rows) {
      map[r.buildingId] = Math.max(map[r.buildingId] ?? 0, r.floor);
    }
    return map;
  }, [rows]);

  const formatFloor = useCallback(
    (f: number, buildingId: number) => {
      if (f === 0) return 'Ground Floor';
      const mod100 = f % 100;
      const suffix =
        mod100 >= 11 && mod100 <= 13
          ? 'th'
          : f % 10 === 1
            ? 'st'
            : f % 10 === 2
              ? 'nd'
              : f % 10 === 3
                ? 'rd'
                : 'th';
      const ordinal = `${f}${suffix} Floor`;
      const maxF = maxFloorByBuilding[buildingId] ?? f;
      return f === maxF && maxF > 0 ? `Top Floor / ${ordinal}` : ordinal;
    },
    [maxFloorByBuilding],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedWingId && String(r.wing?.id ?? r.wingId ?? '') !== selectedWingId) {
        return false;
      }
      if (statusFilter !== 'all') {
        const displayValue =
          r.status === 'maintenance'
            ? 'maintenance'
            : r.status === 'vacant'
              ? 'vacant'
              : r.occupancyStatus === 'tenant_occupied'
                ? 'tenant_occupied'
                : 'owner_occupied';
        if (displayValue !== statusFilter) return false;
      }
      if (floorFilter !== '' && String(r.floor) !== floorFilter) return false;
      if (!q) return true;
      return (
        r.unitNumber.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        (r.wing?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, selectedWingId, statusFilter, floorFilter]);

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
      setSelectedWingId('');
      if (!bId) {
        if (buildings.length === 0) {
          setWings([]);
          setRows([]);
          setLoading(false);
          return;
        }
        setLoading(true);
        setError(null);
        try {
          const headers = getAuthHeaders();
          const [wLists, uLists] = await Promise.all([
            Promise.all(
              buildings.map((b) =>
                apiRequest<WingOption[]>(`/wings?buildingId=${b.id}`, {
                  headers,
                }),
              ),
            ),
            Promise.all(
              buildings.map((b) =>
                apiRequest<UnitRow[]>(`/units?buildingId=${b.id}`, { headers }),
              ),
            ),
          ]);
          setWings(wLists.flat());
          setRows(uLists.flat());
        } catch (err) {
          setError(
            err instanceof ApiError ? err.message : 'Failed to load units.',
          );
        } finally {
          setLoading(false);
        }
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
    [buildings],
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
          const urlBuildingId = params.get('buildingId') ?? '';
          const urlWingId = params.get('wingId') ?? '';
          const firstBId =
            urlBuildingId && bList.some((b) => String(b.id) === urlBuildingId)
              ? urlBuildingId
              : '';
          const urlFloor = params.get('floor') ?? '';
          setSelectedBuildingId(firstBId);
          setSelectedWingId(urlWingId);
          setFloorFilter(urlFloor);
          if (!firstBId) {
            if (bList.length === 0) {
              setWings([]);
              setRows([]);
              setLoading(false);
              return;
            }
            const [wLists, uLists] = await Promise.all([
              Promise.all(
                bList.map((b) =>
                  apiRequest<WingOption[]>(`/wings?buildingId=${b.id}`, {
                    headers,
                  }),
                ),
              ),
              Promise.all(
                bList.map((b) =>
                  apiRequest<UnitRow[]>(`/units?buildingId=${b.id}`, {
                    headers,
                  }),
                ),
              ),
            ]);
            if (active) {
              setWings(wLists.flat());
              setRows(uLists.flat());
            }
            return;
          }
          const unitQuery = urlWingId
            ? `/units?buildingId=${firstBId}&wingId=${urlWingId}`
            : `/units?buildingId=${firstBId}`;
          const [wList, uList] = await Promise.all([
            apiRequest<WingOption[]>(`/wings?buildingId=${firstBId}`, {
              headers,
            }),
            apiRequest<UnitRow[]>(unitQuery, { headers }),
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
          const params = new URLSearchParams(window.location.search);
          const urlBuildingId = params.get('buildingId') ?? '';
          const urlWingId = params.get('wingId') ?? '';
          const firstBId =
            urlBuildingId && bList.some((b) => String(b.id) === urlBuildingId)
              ? urlBuildingId
              : '';
          const urlFloor = params.get('floor') ?? '';
          setSelectedBuildingId(firstBId);
          setSelectedWingId(urlWingId);
          setFloorFilter(urlFloor);
          if (!firstBId) {
            if (bList.length === 0) {
              setWings([]);
              setRows([]);
              setLoading(false);
              return;
            }
            const [wLists, uLists] = await Promise.all([
              Promise.all(
                bList.map((b) =>
                  apiRequest<WingOption[]>(`/wings?buildingId=${b.id}`, {
                    headers,
                  }),
                ),
              ),
              Promise.all(
                bList.map((b) =>
                  apiRequest<UnitRow[]>(`/units?buildingId=${b.id}`, {
                    headers,
                  }),
                ),
              ),
            ]);
            if (active) {
              setWings(wLists.flat());
              setRows(uLists.flat());
            }
            return;
          }
          const unitQuery = urlWingId
            ? `/units?buildingId=${firstBId}&wingId=${urlWingId}`
            : `/units?buildingId=${firstBId}`;
          const [wList, uList] = await Promise.all([
            apiRequest<WingOption[]>(`/wings?buildingId=${firstBId}`, {
              headers,
            }),
            apiRequest<UnitRow[]>(unitQuery, { headers }),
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
    setFormBuildingId(selectedBuildingId || (buildings[0] ? String(buildings[0].id) : ''));
    setUnitNumber('');
    setWingId(selectedWingId);
    setFloor('1');
    setType('2BHK');
    setSquareFeet('');
    setMonthlyMaintenance('0');
    setFormStatus('vacant');
    setFormOccupancyStatus('vacant');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: UnitRow) {
    setEditingRow(row);
    setFormBuildingId(String(row.buildingId));
    setUnitNumber(row.unitNumber);
    setWingId(row.wingId ? String(row.wingId) : '');
    setFloor(String(row.floor));
    setType(row.type);
    setSquareFeet(row.squareFeet ? String(row.squareFeet) : '');
    setMonthlyMaintenance(String(row.monthlyMaintenance));
    setFormStatus(row.status);
    setFormOccupancyStatus(row.occupancyStatus ?? 'vacant');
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

  async function handleConfirmDeleteUnit() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/units/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete unit.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Flats &amp; Residential Units
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track unit occupancy, floor numbers, square footage, assigned residents and maintenance dues.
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

          <Button
            onClick={openCreateModal}
            disabled={buildings.length === 0}
            leftIcon={
              <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
            }
          >
            Add New Unit
          </Button>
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
        hasFilters={Boolean(
          search.trim() ||
            selectedBuildingId !== '' ||
            selectedWingId !== '' ||
            statusFilter !== 'all' ||
            floorFilter !== '',
        )}
        onReset={() => {
          setSearch('');
          setSelectedBuildingId('');
          setSelectedWingId('');
          setStatusFilter('all');
          setFloorFilter('');
          table.setPage(1);
          void loadWingsAndUnits('');
        }}
        fields={[
          {
            label: 'Building',
            control: (
              <select
                value={selectedBuildingId}
                aria-label="Select block"
                onChange={(e) => {
                  const nextBId = e.target.value;
                  setSelectedBuildingId(nextBId);
                  setSelectedWingId('');
                  setFloorFilter('');
                  table.setPage(1);
                  void loadWingsAndUnits(nextBId);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Buildings</option>
                {buildings.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Wing',
            control: (
              <select
                value={selectedWingId}
                aria-label="Filter by wing"
                onChange={(e) => {
                  const nextWId = e.target.value;
                  setSelectedWingId(nextWId);
                  setFloorFilter('');
                  table.setPage(1);
                  if (selectedBuildingId) {
                    void loadUnits(selectedBuildingId, nextWId || undefined);
                  }
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Wings</option>
                {wings.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Floor',
            control: (
              <select
                value={floorFilter}
                aria-label="Filter by floor"
                onChange={(e) => {
                  setFloorFilter(e.target.value);
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="">All Floors</option>
                {floorOptions.map((f) => (
                  <option key={f} value={String(f)}>
                    {f === 0 ? 'Ground Floor' : `Floor ${f}`}
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Status',
            control: (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(
                    e.target.value as
                      | 'all'
                      | 'owner_occupied'
                      | 'tenant_occupied'
                      | 'maintenance'
                      | 'vacant',
                  );
                  table.setPage(1);
                }}
                className={FILTER_SELECT_CLASS}
              >
                <option value="all">All Statuses</option>
                <option value="owner_occupied">Owner Occupied</option>
                <option value="tenant_occupied">Tenant Occupied</option>
                <option value="maintenance">Maintenance</option>
                <option value="vacant">Vacant</option>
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
                <th className="px-4 py-3">Resident / Occupant</th>
                <SortableHeader label="Sq. Ft." sortKey="squareFeet" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Maintenance" sortKey="monthlyMaintenance" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading flats...
                  </td>
                </tr>
              ) : buildings.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Create a block first before adding flats.
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No flats found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-[#14b8a6]">
                      {row.unitNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatFloor(row.floor, row.buildingId)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.wing?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.type}</td>
                    <td className="px-4 py-3">
                      {residentsByUnitId[row.id] ? (
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900">
                            {residentsByUnitId[row.id].name}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <i
                              aria-hidden="true"
                              className="fi fi-rr-phone-call text-[10px] leading-none"
                            />
                            {residentsByUnitId[row.id].phone ? (
                              <a
                                href={`tel:${residentsByUnitId[row.id].phone}`}
                                className="hover:text-[#14b8a6] hover:underline"
                              >
                                {residentsByUnitId[row.id].phone}
                              </a>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <i
                              aria-hidden="true"
                              className="fi fi-rr-envelope text-[10px] leading-none"
                            />
                            {residentsByUnitId[row.id].email ? (
                              <a
                                href={`mailto:${residentsByUnitId[row.id].email}`}
                                className="hover:text-[#14b8a6] hover:underline"
                              >
                                {residentsByUnitId[row.id].email}
                              </a>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="italic text-slate-400">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.squareFeet ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      ₹ {Number(row.monthlyMaintenance).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      {(() => {
                        const displayValue =
                          row.status === 'maintenance'
                            ? 'maintenance'
                            : row.status === 'vacant'
                              ? 'vacant'
                              : row.occupancyStatus === 'tenant_occupied'
                                ? 'tenant_occupied'
                                : 'owner_occupied';
                        return (
                          <select
                            value={displayValue}
                            disabled={savingId === row.id}
                            aria-label={`Status for ${row.unitNumber}`}
                            onChange={async (e) => {
                              const next = e.target.value as
                                | 'owner_occupied'
                                | 'tenant_occupied'
                                | 'maintenance'
                                | 'vacant';
                              const nextStatus: UnitStatus =
                                next === 'maintenance'
                                  ? 'maintenance'
                                  : next === 'vacant'
                                    ? 'vacant'
                                    : 'occupied';
                              const nextOcc =
                                next === 'owner_occupied' ||
                                next === 'tenant_occupied'
                                  ? next
                                  : 'vacant';
                              setSavingId(row.id);
                              setError(null);
                              try {
                                const updated = await apiRequest<UnitRow>(
                                  `/units/${row.id}`,
                                  {
                                    method: 'PATCH',
                                    headers: getAuthHeaders(),
                                    body: JSON.stringify({
                                      status: nextStatus,
                                      occupancyStatus: nextOcc,
                                    }),
                                  },
                                );
                                setRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, ...updated } : r,
                                  ),
                                );
                              } catch (err) {
                                setError(
                                  err instanceof ApiError
                                    ? err.message
                                    : 'Failed to update status.',
                                );
                              } finally {
                                setSavingId(null);
                              }
                            }}
                            className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold outline-none focus:border-[#0f766e] ${
                              displayValue === 'owner_occupied'
                                ? 'bg-emerald-50 text-emerald-700'
                                : displayValue === 'tenant_occupied'
                                  ? 'bg-purple-100 text-purple-800'
                                  : displayValue === 'maintenance'
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            <option value="owner_occupied">Owner Occupied</option>
                            <option value="tenant_occupied">Tenant Occupied</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="vacant">Vacant</option>
                          </select>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="icon"
                          aria-label={`View ${row.unitNumber}`}
                          onClick={() => void openViewModal(row)}
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-eye text-xs leading-none"
                          />
                        </Button>
                        <Button
                          variant="secondary"
                          size="icon"
                          aria-label={`Edit ${row.unitNumber}`}
                          onClick={() => openEditModal(row)}
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-edit text-xs leading-none"
                          />
                        </Button>
                        <Button
                          variant="danger"
                          size="icon"
                          aria-label={`Delete ${row.unitNumber}`}
                          onClick={() => setDeleteTarget(row)}
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-trash text-xs leading-none"
                          />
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
        title="Delete Flat / Unit"
        description={
          deleteTarget
            ? `Are you sure you want to delete flat "${deleteTarget.unitNumber}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDeleteUnit}
        onClose={() => setDeleteTarget(null)}
      />

      {viewTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setViewTarget(null)}
          >
            <div
              className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setViewTarget(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              <span className="inline-block rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold text-[#14b8a6]">
                {buildings.find((b) => b.id === viewTarget.buildingId)?.name ??
                  'Block'}{' '}
                • {viewTarget.wing?.name ?? 'Main'}
              </span>
              <h2 className="mt-1.5 text-xl font-bold text-[#14b8a6]">
                Flat {viewTarget.unitNumber}
              </h2>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {viewTarget.floor === 0
                      ? 'Ground'
                      : `Floor ${viewTarget.floor}`}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    Floor Level
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {viewTarget.type}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    Configuration
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {viewTarget.squareFeet
                      ? `${viewTarget.squareFeet} sqft`
                      : '—'}
                  </p>
                  <p className="text-[10px] font-medium text-slate-500">
                    Carpet Area
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-3 text-xs">
                <p className="font-semibold text-slate-500">
                  Current Occupant / Resident:
                </p>
                {loadingResident ? (
                  <p className="mt-1 text-slate-400">Loading...</p>
                ) : viewResident ? (
                  <div className="mt-1">
                    <p className="text-sm font-bold text-slate-900">
                      {viewResident.name}{' '}
                      <span className="text-xs font-semibold uppercase text-slate-500">
                        ({viewResident.occupancyType})
                      </span>
                    </p>
                    <p className="text-slate-500">
                      {[viewResident.phone, viewResident.email]
                        .filter(Boolean)
                        .join(' • ') || '—'}
                    </p>
                  </div>
                ) : (
                  <p className="mt-1 italic text-slate-400">Unassigned</p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-500">Monthly Due:</p>
                  <p className="mt-1 text-sm font-bold text-[#14b8a6]">
                    ₹ {Number(viewTarget.monthlyMaintenance).toFixed(2)}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-500">
                    Occupancy Status:
                  </p>
                  <span
                    className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_BADGE[viewTarget.status]}`}
                  >
                    {viewTarget.status}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div>
                  <p className="text-slate-500">Registered Vehicles</p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {viewResident?.vehicleCount ?? 0} Vehicles Registered
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Family Members</p>
                  <p className="mt-0.5 font-bold text-slate-900">
                    {viewResident?.familyCount ?? 0} Family Members Listed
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
                {editingRow ? 'Edit Flat / Unit' : 'Add New Unit'}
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
                      Block *
                    </label>
                    <select
                      value={formBuildingId}
                      onChange={(e) => {
                        setFormBuildingId(e.target.value);
                        setWingId('');
                      }}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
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
                      Wing
                    </label>
                    <select
                      value={wingId}
                      onChange={(e) => setWingId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="">No Wing</option>
                      {wings.map((w) => (
                        <option key={w.id} value={String(w.id)}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Flat / Unit Number *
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
                      Floor Number *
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

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Unit Type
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
                      Area (Sq. Feet)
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

                <div className="grid gap-3 sm:grid-cols-2">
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
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Occupancy Status
                    </label>
                    <select
                      value={formOccupancyStatus}
                      onChange={(e) =>
                        setFormOccupancyStatus(
                          e.target.value as
                            | 'owner_occupied'
                            | 'tenant_occupied'
                            | 'vacant',
                        )
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="owner_occupied">Owner Occupied</option>
                      <option value="tenant_occupied">Tenant Occupied</option>
                      <option value="vacant">Vacant</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as UnitStatus)
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} className="capitalize">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="secondary" onClick={closeModal}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={submitting}
                    disabled={
                      submitting ||
                      !formBuildingId ||
                      !unitNumber.trim() ||
                      floor.trim() === ''
                    }
                  >
                    {editingRow ? 'Update Unit' : 'Create Unit'}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
