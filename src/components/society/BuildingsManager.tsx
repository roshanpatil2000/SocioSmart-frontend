'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { TableFilterBar } from '@/components/common/TableControls';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface BuildingRow {
  id: number;
  societyId: number;
  name: string;
  totalFloors: number;
  description: string | null;
  _count?: {
    wings: number;
    units: number;
  };
}

interface UnitSummary {
  id: number;
  buildingId: number;
  status?: string;
}

interface ChairmanSummary {
  id: number;
  buildingId?: number | null;
  wingId?: number | null;
  status?: string;
  designation?: string | null;
  user?: {
    name?: string | null;
  } | null;
}

interface ResidentSummary {
  id: number;
  unit?: {
    building?: {
      id?: number | null;
    } | null;
  } | null;
}

export function BuildingsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState<string>('');
  const [rows, setRows] = useState<BuildingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<BuildingRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BuildingRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');
  const [totalFloors, setTotalFloors] = useState('1');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [unitsByBuilding, setUnitsByBuilding] = useState<
    Record<number, { total: number; occupied: number; vacant: number }>
  >({});
  const [chairmenByBuilding, setChairmenByBuilding] = useState<
    Record<number, string[]>
  >({});
  const [membersByBuilding, setMembersByBuilding] = useState<
    Record<number, number>
  >({});

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const loadBuildingDetails = useCallback(
    async (
      buildingList: BuildingRow[],
      societyId: string,
      headers: Record<string, string>,
    ) => {
      const unitStats: Record<
        number,
        { total: number; occupied: number; vacant: number }
      > = {};
      await Promise.all(
        buildingList.map(async (b) => {
          try {
            const units = await apiRequest<UnitSummary[]>(
              `/units?buildingId=${b.id}`,
              { headers },
            );
            const occupied = units.filter(
              (u) => (u.status ?? '').toLowerCase() === 'occupied',
            ).length;
            unitStats[b.id] = {
              total: units.length,
              occupied,
              vacant: Math.max(0, units.length - occupied),
            };
          } catch {
            unitStats[b.id] = {
              total: b._count?.units ?? 0,
              occupied: 0,
              vacant: b._count?.units ?? 0,
            };
          }
        }),
      );
      setUnitsByBuilding(unitStats);

      const query = societyId ? `?societyId=${societyId}` : '';
      try {
        const chairmen = await apiRequest<ChairmanSummary[]>(
          `/building-assignments${query}`,
          { headers },
        );
        const cmap: Record<number, string[]> = {};
        const societyLevelChairmen: string[] = [];
        for (const c of chairmen) {
          if (
            !c.user?.name ||
            (c.status && c.status.toLowerCase() !== 'active')
          ) {
            continue;
          }
          const label = c.designation
            ? `${c.user.name} (${c.designation})`
            : `${c.user.name} (Chairman)`;
          if (c.buildingId === null || c.buildingId === undefined) {
            if (!societyLevelChairmen.includes(label)) {
              societyLevelChairmen.push(label);
            }
            continue;
          }
          if (!cmap[c.buildingId]) cmap[c.buildingId] = [];
          if (!cmap[c.buildingId].includes(label)) {
            cmap[c.buildingId].push(label);
          }
        }
        if (societyLevelChairmen.length > 0) {
          for (const b of buildingList) {
            const existing = cmap[b.id] ?? [];
            cmap[b.id] = [
              ...existing,
              ...societyLevelChairmen.filter((l) => !existing.includes(l)),
            ];
          }
        }
        setChairmenByBuilding(cmap);
      } catch {
        setChairmenByBuilding({});
      }

      try {
        const residents = await apiRequest<ResidentSummary[]>(
          `/residents${query}`,
          { headers },
        );
        const mmap: Record<number, number> = {};
        for (const r of residents) {
          const bid = r.unit?.building?.id;
          if (bid) mmap[bid] = (mmap[bid] ?? 0) + 1;
        }
        setMembersByBuilding(mmap);
      } catch {
        setMembersByBuilding({});
      }
    },
    [],
  );

  const fetchBuildings = useCallback(
    async (societyId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const token = getToken();
        const headers: Record<string, string> = token
          ? { Authorization: `Bearer ${token}` }
          : {};
        const query = societyId ? `?societyId=${societyId}` : '';
        const data = await apiRequest<BuildingRow[]>(`/buildings${query}`, {
          headers,
        });
        setRows(data);
        void loadBuildingDetails(data, societyId ?? '', headers);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load buildings.',
        );
      } finally {
        setLoading(false);
      }
    },
    [loadBuildingDetails],
  );

  useEffect(() => {
    let active = true;
    const user = getStoredUser();
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    if (!user) return;

    if (user.role === ROLES.SUPER_ADMIN) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsSuperAdmin(true);
      const params = new URLSearchParams(window.location.search);
      const urlSocietyId =
        params.get('id') ??
        params.get('societyId') ??
        localStorage.getItem('sm_admin_society_id') ??
        '';

      apiRequest<SocietyOption[]>('/societies', { headers })
        .then((list) => {
          if (!active) return;
          setSocieties(list);
          const initialId =
            urlSocietyId && list.some((s) => String(s.id) === urlSocietyId)
              ? urlSocietyId
              : list[0]
                ? String(list[0].id)
                : '';
          setSelectedSocietyId(initialId);
          if (initialId) {
            return apiRequest<BuildingRow[]>(
              `/buildings?societyId=${initialId}`,
              { headers },
            ).then((data) => {
              if (active) {
                setRows(data);
                void loadBuildingDetails(data, initialId, headers);
              }
            });
          }
          setRows([]);
        })
        .catch((err: unknown) => {
          if (active) {
            setError(
              err instanceof ApiError
                ? err.message
                : 'Failed to load societies.',
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      const socId = user.societyId ? String(user.societyId) : '';
      apiRequest<BuildingRow[]>('/buildings', { headers })
        .then((data) => {
          if (active) {
            setRows(data);
            void loadBuildingDetails(data, socId, headers);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            setError(
              err instanceof ApiError
                ? err.message
                : 'Failed to load buildings.',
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
  }, [loadBuildingDetails]);

  function openCreateModal() {
    setEditingRow(null);
    setName('');
    setTotalFloors('1');
    setDescription('');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: BuildingRow) {
    setEditingRow(row);
    setName(row.name);
    setTotalFloors(String(row.totalFloors));
    setDescription(row.description ?? '');
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingRow(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Building name is required.');
      return;
    }

    const floorsNum = Number(totalFloors);
    if (!Number.isInteger(floorsNum) || floorsNum < 1) {
      setFormError('Total floors must be an integer of at least 1.');
      return;
    }

    if (isSuperAdmin && !editingRow && !selectedSocietyId) {
      setFormError('Please select a society first.');
      return;
    }

    setSubmitting(true);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      if (editingRow) {
        const updated = await apiRequest<BuildingRow>(
          `/buildings/${editingRow.id}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              name: name.trim(),
              totalFloors: floorsNum,
              description: description.trim() || undefined,
            }),
          },
        );
        setRows((prev) =>
          prev.map((row) =>
            row.id === editingRow.id ? { ...row, ...updated } : row,
          ),
        );
      } else {
        const created = await apiRequest<BuildingRow>('/buildings', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...(isSuperAdmin && { societyId: Number(selectedSocietyId) }),
            name: name.trim(),
            totalFloors: floorsNum,
            description: description.trim() || undefined,
          }),
        });
        setRows((prev) => [...prev, { ...created, _count: { wings: 0, units: 0 } }]);
      }

      closeModal();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save building.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      await apiRequest(`/buildings/${deleteTarget.id}`, {
        method: 'DELETE',
        headers,
      });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete block.',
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
            Blocks
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage residential blocks, wings, floors, and unit distribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && societies.length > 0 && (
            <select
              value={selectedSocietyId}
              aria-label="Select society"
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedSocietyId(nextId);
                void fetchBuildings(nextId);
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
          <Link href="/society/chairmen">
            <Button
              variant="secondary"
              leftIcon={<i aria-hidden="true" className="fi fi-rr-users-alt text-xs leading-none" />}
            >
              Manage Chairmen
            </Button>
          </Link>
          <Button
            onClick={openCreateModal}
            disabled={isSuperAdmin && !selectedSocietyId}
            leftIcon={<i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />}
          >
            Add Block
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
        searchLabel="Search Block"
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by block name or code..."
        fields={[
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
              </select>
            ),
          },
        ]}
        hasFilters={Boolean(search.trim()) || statusFilter !== 'all'}
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
        }}
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : isSuperAdmin && societies.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          Create a society first before adding blocks.
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No blocks found.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredRows.map((row) => {
            const unitStat = unitsByBuilding[row.id] ?? {
              total: row._count?.units ?? 0,
              occupied: 0,
              vacant: row._count?.units ?? 0,
            };
            const wingCount = row._count?.wings ?? 0;
            const memberCount = membersByBuilding[row.id] ?? 0;
            const chairmanNames = chairmenByBuilding[row.id] ?? [];
            const hasChairman = chairmanNames.length > 0;
            const blockCode = `BLK-${row.name.replace(/building|block/gi, '').trim().toUpperCase() || row.id}`;

            return (
              <SpotlightCard
                key={row.id}
                className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <i
                      aria-hidden="true"
                      className="fi fi-rr-building text-base leading-none text-slate-500"
                    />
                    <h2 className="truncate text-base font-bold text-slate-900">
                      {row.name}
                    </h2>
                    <span className="shrink-0 rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#14b8a6]">
                      {blockCode}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    Active
                  </span>
                </div>

                {/* 3x2 Metrics Box */}
                <div className="grid grid-cols-3 gap-y-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-4 text-center">
                  <div>
                    <p className="text-lg font-bold text-slate-900">
                      {row.totalFloors}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Floors
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-[#0f766e]">
                      {wingCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Wings
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-slate-900">
                      {unitStat.total}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Flats
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-emerald-600">
                      {unitStat.occupied}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Occupied Flats
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-amber-600">
                      {unitStat.vacant}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Vacant Flats
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-indigo-600">
                      {memberCount}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Members
                    </p>
                  </div>
                </div>

                {/* Chairman Row */}
                {/* TODO: Later instead of a free-text string, use a dropdown list to choose Chairman / Co-Chairman options and display them here and on /society/buildings/<id>. */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <p className="text-xs text-slate-500">
                    Chairman:{' '}
                    {hasChairman ? (
                      <span className="font-semibold text-sky-600">
                        {chairmanNames.join(', ')}
                      </span>
                    ) : (
                      <span className="font-medium text-slate-400">
                        Unassigned
                      </span>
                    )}
                  </p>
                  {hasChairman && (
                    <Link href={`/society/buildings/${row.id}`}>
                      <Button size="sm">Open Block →</Button>
                    </Link>
                  )}
                </div>

                {/* Footer Links & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/society/wings?buildingId=${row.id}`}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Wings ({wingCount})
                    </Link>
                    <Link
                      href={`/society/units?buildingId=${row.id}`}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Flats ({unitStat.total})
                    </Link>
                    <Link
                      href={`/society/members?buildingId=${row.id}`}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      Members ({memberCount})
                    </Link>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Link href={`/society/buildings/${row.id}`} aria-label={`View ${row.name}`}>
                      <Button variant="secondary" size="icon">
                        <i aria-hidden="true" className="fi fi-rr-eye text-xs leading-none" />
                      </Button>
                    </Link>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label={`Edit ${row.name}`}
                      onClick={() => openEditModal(row)}
                    >
                      <i aria-hidden="true" className="fi fi-rr-edit text-xs leading-none" />
                    </Button>
                    <Button
                      variant="danger"
                      size="icon"
                      aria-label={`Delete ${row.name}`}
                      onClick={() => setDeleteTarget(row)}
                    >
                      <i aria-hidden="true" className="fi fi-rr-trash text-xs leading-none" />
                    </Button>
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Block"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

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
                {editingRow ? `Edit ${editingRow.name}` : 'Add New Block'}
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
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Block Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Tower A"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Total Floors *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={totalFloors}
                    onChange={(e) => setTotalFloors(e.target.value)}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Optional description"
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
                        : 'Create Block'}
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
