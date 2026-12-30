'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { SkeletonPage } from '@/components/common/Loaders';
import { TableFilterBar } from '@/components/common/TableControls';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface UnitRow {
  id: number;
  unitNumber: string;
  floor: number;
  type: string;
  status: string;
  buildingId?: number;
  wingId?: number | null;
  floorDescription?: string | null;
  building?: { id: number; name: string } | null;
  wing?: { id: number; name: string } | null;
}

function getFloorLabel(floor: number): string {
  if (floor === 0) return 'Ground Floor';
  const mod100 = floor % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${floor}th Floor`;
  switch (floor % 10) {
    case 1:
      return `${floor}st Floor`;
    case 2:
      return `${floor}nd Floor`;
    case 3:
      return `${floor}rd Floor`;
    default:
      return `${floor}th Floor`;
  }
}

export function FloorsView() {
  const { activeSocietyId, isSuperAdmin } = useActiveSociety();
  const user = getStoredUser();
  const resolvedId =
    !isSuperAdmin && user?.societyId
      ? user.societyId
      : activeSocietyId ??
        (typeof window !== 'undefined'
          ? Number(
              new URLSearchParams(window.location.search).get('id') ??
                new URLSearchParams(window.location.search).get('societyId') ??
                localStorage.getItem('sm_admin_society_id') ??
                0,
            ) || null
          : null);

  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('');
  const [wingFilter, setWingFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  type FloorGroup = {
    key: string;
    buildingId: number;
    building: string;
    wingId: number | null;
    wing: string;
    floor: number;
    floorName: string;
    description: string;
    units: UnitRow[];
  };

  const [editingGroup, setEditingGroup] = useState<FloorGroup | null>(null);
  const [creatingFloor, setCreatingFloor] = useState(false);
  const [editBuildingId, setEditBuildingId] = useState('');
  const [editWingId, setEditWingId] = useState('');
  const [editFloorLevel, setEditFloorLevel] = useState('1');
  const [editFloorName, setEditFloorName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [extraFloors, setExtraFloors] = useState<FloorGroup[]>([]);

  const [deleteTarget, setDeleteTarget] = useState<FloorGroup | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  function openCreateFloor() {
    setEditingGroup(null);
    setCreatingFloor(true);
    setEditBuildingId(buildingOptions[0]?.[0] ?? '');
    setEditWingId('');
    setEditFloorLevel('1');
    setEditFloorName('');
    setEditDescription('');
    setEditStatus('active');
    setEditError(null);
  }

  function openEditFloor(g: FloorGroup) {
    setCreatingFloor(false);
    setEditingGroup(g);
    setEditBuildingId(String(g.buildingId));
    setEditWingId(g.wingId ? String(g.wingId) : '');
    setEditFloorLevel(String(g.floor));
    setEditFloorName(g.floorName);
    setEditDescription(g.description === '—' ? '' : g.description);
    setEditStatus('active');
    setEditError(null);
  }

  function closeFloorModal() {
    setCreatingFloor(false);
    setEditingGroup(null);
    setEditError(null);
  }

  const isEditDirty = creatingFloor
    ? Boolean(editBuildingId && editFloorName.trim())
    : editingGroup
      ? editBuildingId !== String(editingGroup.buildingId) ||
        editWingId !==
          (editingGroup.wingId ? String(editingGroup.wingId) : '') ||
        editFloorLevel.trim() !== String(editingGroup.floor) ||
        editFloorName.trim() !== editingGroup.floorName ||
        editDescription.trim() !==
          (editingGroup.description === '—' ? '' : editingGroup.description) ||
        editStatus !== 'active'
      : false;

  async function handleSaveFloor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nextFloor = Number(editFloorLevel);
    if (!editBuildingId) {
      setEditError('Please select a building.');
      return;
    }
    if (!Number.isInteger(nextFloor) || nextFloor < 0) {
      setEditError('Floor number must be a non-negative integer.');
      return;
    }
    if (!editFloorName.trim()) {
      setEditError('Floor display name is required.');
      return;
    }

    if (creatingFloor) {
      const bName =
        buildingOptions.find(([id]) => id === editBuildingId)?.[1] ??
        'Building';
      const wName =
        wingOptions.find(([k]) => k === editWingId)?.[1] ?? 'Main';
      setExtraFloors((prev) => [
        ...prev,
        {
          key: `custom-${editBuildingId}-${editWingId || 'main'}-${nextFloor}-${Date.now()}`,
          buildingId: Number(editBuildingId),
          building: bName,
          wingId: editWingId ? Number(editWingId) : null,
          wing: wName,
          floor: nextFloor,
          floorName: editFloorName.trim(),
          description: editDescription.trim() || '—',
          units: [],
        },
      ]);
      closeFloorModal();
      return;
    }

    if (!editingGroup) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      await Promise.all(
        editingGroup.units.map((u) =>
          apiRequest(`/units/${u.id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              floor: nextFloor,
              ...(editWingId ? { wingId: Number(editWingId) } : {}),
            }),
          }),
        ),
      );
      closeFloorModal();
      await queryClient.invalidateQueries({
        queryKey: ['society-floors-units', resolvedId],
      });
    } catch (err) {
      setEditError(
        err instanceof ApiError ? err.message : 'Failed to update floor.',
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDeleteFloor() {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      await Promise.all(
        deleteTarget.units.map((u) =>
          apiRequest(`/units/${u.id}`, {
            method: 'DELETE',
            headers,
          }),
        ),
      );
      setDeleteTarget(null);
      await queryClient.invalidateQueries({
        queryKey: ['society-floors-units', resolvedId],
      });
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Failed to delete floor.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const { data: units = [], isLoading, error } = useQuery<UnitRow[]>({
    queryKey: ['society-floors-units', resolvedId],
    queryFn: async () => {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const qs = resolvedId ? `?societyId=${resolvedId}` : '';
      const buildings = await apiRequest<{ id: number; name: string }[]>(
        `/buildings${qs}`,
        { headers },
      );
      if (!buildings.length) return [];
      const lists = await Promise.all(
        buildings.map((b) =>
          apiRequest<UnitRow[]>(`/units?buildingId=${b.id}`, { headers }).then(
            (rows) =>
              rows.map((u) => ({
                ...u,
                buildingId: u.buildingId ?? b.id,
                building: u.building ?? { id: b.id, name: b.name },
              })),
          ),
        ),
      );
      return lists.flat();
    },
  });

  const groups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        buildingId: number;
        building: string;
        wingId: number | null;
        wing: string;
        floor: number;
        floorName: string;
        description: string;
        units: UnitRow[];
      }
    >();
    for (const u of units) {
      const buildingId = u.building?.id ?? u.buildingId ?? 0;
      const building = u.building?.name ?? 'Building';
      const wingId = u.wing?.id ?? u.wingId ?? null;
      const wing = u.wing?.name ?? 'Main';
      const floor = Number(u.floor ?? 0);
      const key = `${buildingId}-${wingId ?? wing}-${floor}`;
      const existing = map.get(key);
      if (existing) {
        existing.units.push(u);
      } else {
        map.set(key, {
          key,
          buildingId,
          building,
          wingId,
          wing,
          floor,
          floorName: getFloorLabel(floor),
          description: '',
          units: [u],
        });
      }
    }

    return Array.from(map.values())
      .map((g) => {
        const sorted = [...g.units].sort((a, b) =>
          a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true }),
        );
        const realDesc = sorted
          .map((u) => u.floorDescription?.trim())
          .find((d) => Boolean(d));
        const desc =
          realDesc ||
          (sorted.length === 0
            ? '—'
            : sorted.length === 1
              ? `Residential Unit ${sorted[0].unitNumber}`
              : `Residential Units ${sorted[0].unitNumber} to ${sorted[sorted.length - 1].unitNumber}`);
        return { ...g, units: sorted, description: desc };
      })
      .sort(
        (a, b) =>
          a.building.localeCompare(b.building) ||
          a.wing.localeCompare(b.wing) ||
          a.floor - b.floor,
      );
  }, [units]);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const buildingOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const g of groups) seen.set(String(g.buildingId), g.building);
    return Array.from(seen.entries());
  }, [groups]);

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const wingOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const g of groups) {
      if (buildingFilter && String(g.buildingId) !== buildingFilter) continue;
      seen.set(g.wing, g.wing);
    }
    return Array.from(seen.entries());
  }, [groups, buildingFilter]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...groups, ...extraFloors].filter((g) => {
      if (buildingFilter && String(g.buildingId) !== buildingFilter) {
        return false;
      }
      if (wingFilter && g.wing !== wingFilter) return false;
      if (statusFilter === 'inactive') return false;
      if (!q) return true;
      return (
        g.floorName.toLowerCase().includes(q) ||
        g.building.toLowerCase().includes(q) ||
        g.wing.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
      );
    });
  }, [groups, extraFloors, search, buildingFilter, wingFilter, statusFilter]);

  if (isLoading) return <SkeletonPage />;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load floors overview.'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Floors
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure vertical floor levels across residential buildings and wings.
          </p>
        </div>

        <Button
          onClick={openCreateFloor}
          leftIcon={
            <i
              aria-hidden="true"
              className="fi fi-rr-plus text-xs leading-none"
            />
          }
        >
          Add New Floor
        </Button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      <TableFilterBar
        searchLabel="Search Floor"
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by floor name..."
        fields={[
          {
            label: 'Building',
            control: (
              <select
                value={buildingFilter}
                aria-label="Building"
                onChange={(e) => {
                  setBuildingFilter(e.target.value);
                  setWingFilter('');
                }}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#0f766e]"
              >
                <option value="">All Buildings</option>
                {buildingOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            label: 'Wing',
            control: (
              <select
                value={wingFilter}
                aria-label="Wing"
                onChange={(e) => setWingFilter(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#0f766e]"
              >
                <option value="">All Wings</option>
                {wingOptions.map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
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
                aria-label="Status"
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#0f766e]"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            ),
          },
        ]}
        hasFilters={
          Boolean(search.trim()) ||
          Boolean(buildingFilter) ||
          Boolean(wingFilter) ||
          statusFilter !== 'all'
        }
        onReset={() => {
          setSearch('');
          setBuildingFilter('');
          setWingFilter('');
          setStatusFilter('all');
        }}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Floor Name</th>
                <th className="px-4 py-3">Block &amp; Wing</th>
                <th className="px-4 py-3">Floor Level</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Flats on Floor</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No floors found.
                  </td>
                </tr>
              ) : (
                filteredGroups.map((g) => {
                  const unitsHref = `/society/units?buildingId=${g.buildingId}${g.wingId ? `&wingId=${g.wingId}` : ''}&floor=${g.floor}`;
                  return (
                    <tr key={g.key} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14b8a6]">
                        <Link href={unitsHref} className="hover:underline">
                          {g.floorName}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {g.building}
                        </div>
                        <div className="text-xs text-slate-500">{g.wing}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                          Level {g.floor}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {g.description}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {g.units.length} Units
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Active
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={unitsHref} aria-label={`View units on ${g.floorName}`}>
                            <Button variant="secondary" size="sm">
                              Units
                            </Button>
                          </Link>
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label={`Edit ${g.floorName}`}
                            onClick={() => openEditFloor(g)}
                          >
                            <i
                              aria-hidden="true"
                              className="fi fi-rr-edit text-xs leading-none"
                            />
                          </Button>
                          <Button
                            variant="danger"
                            size="icon"
                            aria-label={`Delete ${g.floorName}`}
                            onClick={() => setDeleteTarget(g)}
                          >
                            <i
                              aria-hidden="true"
                              className="fi fi-rr-trash text-xs leading-none"
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Floor"
        description={
          deleteTarget
            ? `Are you sure you want to delete ${deleteTarget.floorName} (${deleteTarget.building} • ${deleteTarget.wing})? This will delete all ${deleteTarget.units.length} unit(s) on this floor. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDeleteFloor}
        onClose={() => setDeleteTarget(null)}
      />

      {(editingGroup || creatingFloor) &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeFloorModal}
          >
            <div
              className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeFloorModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              <h2 className="text-lg font-bold text-slate-900">
                {creatingFloor ? 'Add New Floor' : 'Edit Floor'}
              </h2>

              {editError && (
                <div
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {editError}
                </div>
              )}

              <form onSubmit={handleSaveFloor} className="mt-4 space-y-3" noValidate>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Block *
                    </label>
                    <select
                      value={editBuildingId}
                      onChange={(e) => setEditBuildingId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    >
                      {buildingOptions.map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Wing
                    </label>
                    <select
                      value={editWingId}
                      onChange={(e) => setEditWingId(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    >
                      <option value="">All / Main</option>
                      {Array.from(
                        new Map(
                          groups
                            .filter(
                              (g) =>
                                String(g.buildingId) === editBuildingId &&
                                g.wingId !== null,
                            )
                            .map((g) => [String(g.wingId), g.wing]),
                        ).entries(),
                      ).map(([id, name]) => (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Floor Number *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={editFloorLevel}
                      onChange={(e) => setEditFloorLevel(e.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Floor Display Name *
                    </label>
                    <input
                      type="text"
                      value={editFloorName}
                      onChange={(e) => setEditFloorName(e.target.value)}
                      placeholder="e.g. Ground Floor"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description / Remarks
                  </label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="e.g. Entrance Lobby & Visitor Lounge"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as 'active' | 'inactive')
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={closeFloorModal}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={savingEdit}
                    disabled={savingEdit || !isEditDirty}
                  >
                    {creatingFloor ? 'Create Floor' : 'Update Floor'}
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
