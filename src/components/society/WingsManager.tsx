'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  PaginationBar,
  SortableHeader,
  TableFilterBar,
  useTableSort,
} from '@/components/common/TableControls';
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
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name.toLowerCase().includes(q));
  }, [rows, search]);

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
        const firstId = list[0] ? String(list[0].id) : '';
        setSelectedBuildingId(firstId);
        await loadWings(firstId);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load buildings.',
        );
        setLoading(false);
      }
    },
    [loadWings],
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
          const wList = await apiRequest<WingRow[]>(
            `/wings?buildingId=${firstBId}`,
            { headers },
          );
          if (active) setRows(wList);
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
          const wList = await apiRequest<WingRow[]>(
            `/wings?buildingId=${firstBId}`,
            { headers },
          );
          if (active) setRows(wList);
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
    setName('');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: WingRow) {
    setEditingRow(row);
    setName(row.name);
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
          body: JSON.stringify({ name: name.trim() }),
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
            buildingId: Number(selectedBuildingId),
            name: name.trim(),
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

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Wings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage wing subdivisions within each residential block.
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
                void loadWings(nextBId);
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

          <button
            type="button"
            onClick={openCreateModal}
            disabled={!selectedBuildingId}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
          >
            <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
            <span>Add Wing</span>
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
        searchLabel="Search Wing"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search wing name..."
        hasFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('');
          table.setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[500px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Wing Name" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Units" sortKey="units" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading wings...
                  </td>
                </tr>
              ) : buildings.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Create a block first before adding wings.
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No wings found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.name}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row._count?.units ?? 0}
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
                        <span>Rename</span>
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
                {editingRow ? `Rename ${editingRow.name}` : 'Add New Wing'}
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
                    Wing Name *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Wing A1"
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
                        ? 'Save Name'
                        : 'Create Wing'}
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
