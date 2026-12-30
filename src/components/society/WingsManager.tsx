'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import {
  PaginationBar,
  SortableHeader,
  TableFilterBar,
  useTableSort,
} from '@/components/common/TableControls';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface BuildingOption {
  id: number;
  name: string;
}

interface WingRow {
  id: number;
  societyId: number;
  buildingId: number;
  name: string;
  code?: string | null;
  description?: string | null;
  status?: 'active' | 'inactive';
  _count?: {
    units: number;
  };
}

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function WingsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [buildings, setBuildings] = useState<BuildingOption[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState('');
  const [rows, setRows] = useState<WingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<WingRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WingRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');
  const [formBuildingId, setFormBuildingId] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const getWingCode = useCallback(
    (row: WingRow) =>
      row.code ||
      `W-${row.name.replace(/wing/gi, '').trim().toUpperCase() || row.id}`,
    [],
  );

  const isDirty = useMemo(() => {
    if (!editingRow) return true;
    return (
      formBuildingId !== String(editingRow.buildingId) ||
      name.trim() !== editingRow.name ||
      code.trim() !== getWingCode(editingRow) ||
      description.trim() !== (editingRow.description ?? '') ||
      status !== (editingRow.status ?? 'active')
    );
  }, [editingRow, formBuildingId, name, code, description, status, getWingCode]);

  const buildingNameById = useMemo(() => {
    const map: Record<number, string> = {};
    for (const b of buildings) map[b.id] = b.name;
    return map;
  }, [buildings]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (selectedBuildingId && String(r.buildingId) !== selectedBuildingId) {
        return false;
      }
      if (statusFilter !== 'all' && (r.status ?? 'active') !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const bName = (buildingNameById[r.buildingId] ?? '').toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        (r.code ?? '').toLowerCase().includes(q) ||
        bName.includes(q)
      );
    });
  }, [rows, search, selectedBuildingId, statusFilter, buildingNameById]);

  const table = useTableSort(
    filteredRows,
    useCallback((row: WingRow, key: 'name' | 'units') => {
      if (key === 'units') return row._count?.units ?? 0;
      return row.name;
    }, []),
    { key: 'name', direction: 'asc' },
  );

  const loadWings = useCallback(async (buildingId: string) => {
    if (!buildingId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<WingRow[]>(
        `/wings?buildingId=${buildingId}`,
        { headers: getAuthHeaders() },
      );
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load wings.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAllWingsForBuildings = useCallback(
    async (buildingList: BuildingOption[]) => {
      if (buildingList.length === 0) {
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const headers = getAuthHeaders();
        const results = await Promise.all(
          buildingList.map((b) =>
            apiRequest<WingRow[]>(`/wings?buildingId=${b.id}`, { headers }),
          ),
        );
        setRows(results.flat());
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load wings.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const loadBuildingsForSociety = useCallback(
    async (societyId?: string) => {
      setLoading(true);
      setError(null);
      try {
        const query = societyId ? `?societyId=${societyId}` : '';
        const list = await apiRequest<BuildingOption[]>(`/buildings${query}`, {
          headers: getAuthHeaders(),
        });
        setBuildings(list);
        setSelectedBuildingId('');
        await loadAllWingsForBuildings(list);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load buildings.',
        );
        setLoading(false);
      }
    },
    [loadAllWingsForBuildings],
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
          setSelectedBuildingId('');
          if (bList.length === 0) {
            setRows([]);
            setLoading(false);
            return;
          }
          const results = await Promise.all(
            bList.map((b) =>
              apiRequest<WingRow[]>(`/wings?buildingId=${b.id}`, { headers }),
            ),
          );
          if (active) setRows(results.flat());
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
          setSelectedBuildingId('');
          if (bList.length === 0) {
            setRows([]);
            setLoading(false);
            return;
          }
          const results = await Promise.all(
            bList.map((b) =>
              apiRequest<WingRow[]>(`/wings?buildingId=${b.id}`, { headers }),
            ),
          );
          if (active) setRows(results.flat());
        })
        .catch((err: unknown) => {
          if (active) {
            setError(
              err instanceof ApiError ? err.message : 'Failed to load wings.',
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
    setName('');
    setCode('');
    setDescription('');
    setStatus('active');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: WingRow) {
    setEditingRow(row);
    setFormBuildingId(String(row.buildingId));
    setName(row.name);
    setCode(getWingCode(row));
    setDescription(row.description ?? '');
    setStatus(row.status ?? 'active');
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
      setFormError('Wing name is required.');
      return;
    }

    if (!editingRow && !selectedBuildingId) {
      setFormError('Please select a block first.');
      return;
    }

    setSubmitting(true);
    try {
      const headers = getAuthHeaders();

      if (editingRow) {
        const updated = await apiRequest<WingRow>(`/wings/${editingRow.id}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            buildingId: Number(formBuildingId),
            name: name.trim(),
            code: code.trim() || '',
            description: description.trim() || '',
            status,
          }),
        });
        setRows((prev) =>
          prev.map((row) =>
            row.id === editingRow.id ? { ...row, ...updated } : row,
          ),
        );
      } else {
        const created = await apiRequest<WingRow>('/wings', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            buildingId: Number(formBuildingId),
            name: name.trim(),
            ...(code.trim() && { code: code.trim() }),
            ...(description.trim() && { description: description.trim() }),
            status,
          }),
        });
        setRows((prev) => [...prev, { ...created, _count: { units: 0 } }]);
      }

      closeModal();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save wing.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/wings/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete wing.');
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
            Manage Wings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure wings and units linked to specific residential blocks.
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
            disabled={!selectedBuildingId && buildings.length === 0}
            leftIcon={<i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />}
          >
            Add New Wing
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
        searchLabel="Search Wing"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search by wing name or code..."
        fields={[
          {
            label: 'Filter by Building',
            control: (
              <select
                value={selectedBuildingId}
                aria-label="Filter by Building"
                onChange={(e) => {
                  const nextBId = e.target.value;
                  setSelectedBuildingId(nextBId);
                  table.setPage(1);
                  if (nextBId) {
                    void loadWings(nextBId);
                  } else {
                    void loadAllWingsForBuildings(buildings);
                  }
                }}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#0f766e]"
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
          Boolean(selectedBuildingId) ||
          statusFilter !== 'all'
        }
        onReset={() => {
          setSearch('');
          setSelectedBuildingId('');
          setStatusFilter('all');
          table.setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Wing Name" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Block</th>
                <th className="px-4 py-3">Wing Code</th>
                <th className="px-4 py-3">Description</th>
                <SortableHeader label="Total Units" sortKey="units" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Status</th>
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
                    Loading wings...
                  </td>
                </tr>
              ) : buildings.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Create a block first before adding wings.
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No wings found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => {
                  const wingCode =
                    row.code ||
                    `W-${row.name.replace(/wing/gi, '').trim().toUpperCase() || row.id}`;
                  const blockName = buildingNameById[row.buildingId] ?? '—';
                  const unitCount = row._count?.units ?? 0;
                  const rowStatus = row.status ?? 'active';

                  return (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#14b8a6]">
                        <Link
                          href={`/society/units?buildingId=${row.buildingId}&wingId=${row.id}`}
                          className="hover:underline"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {blockName}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#14b8a6]">
                          {wingCode}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {row.description || '—'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {unitCount} Units
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            rowStatus === 'active'
                              ? 'rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700'
                              : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700'
                          }
                        >
                          {rowStatus === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/society/units?buildingId=${row.buildingId}&wingId=${row.id}`}
                          >
                            <Button variant="secondary" size="sm">
                              Units
                            </Button>
                          </Link>
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label={`Edit ${row.name}`}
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
                            aria-label={`Delete ${row.name}`}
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Wing"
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
                {editingRow ? 'Edit Wing' : 'Add New Wing'}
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
                    Parent Block *
                  </label>
                  <select
                    value={formBuildingId}
                    onChange={(e) => setFormBuildingId(e.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  >
                    {buildings.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Wing Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Wing A"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Wing Code
                    </label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="W-A1"
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description / Facing
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. North Wing Facing Garden"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'active' | 'inactive')
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="secondary" onClick={closeModal}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={submitting}
                    disabled={submitting || (Boolean(editingRow) && !isDirty)}
                  >
                    {editingRow ? 'Update Wing' : 'Create Wing'}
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
