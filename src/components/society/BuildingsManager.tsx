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

export function BuildingsManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState<string>('');
  const [rows, setRows] = useState<BuildingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<BuildingRow | null>(null);
  const [name, setName] = useState('');
  const [totalFloors, setTotalFloors] = useState('1');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (row: BuildingRow, key: 'name' | 'totalFloors' | 'wings' | 'units') => {
        if (key === 'wings') return row._count?.wings ?? 0;
        if (key === 'units') return row._count?.units ?? 0;
        return row[key];
      },
      [],
    ),
    { key: 'name', direction: 'asc' },
  );

  const fetchBuildings = useCallback(async (societyId?: string) => {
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
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load buildings.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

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
              if (active) setRows(data);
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
      apiRequest<BuildingRow[]>('/buildings', { headers })
        .then((data) => {
          if (active) setRows(data);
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
  }, []);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Blocks / Buildings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage residential towers and blocks for the active society.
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
          <button
            type="button"
            onClick={openCreateModal}
            disabled={isSuperAdmin && !selectedSocietyId}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-60"
          >
            <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
            <span>Add Block</span>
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
        searchLabel="Search Block"
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          table.setPage(1);
        }}
        searchPlaceholder="Search block name, description..."
        hasFilters={Boolean(search.trim())}
        onReset={() => {
          setSearch('');
          table.setPage(1);
        }}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Block Name" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Floors" sortKey="totalFloors" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Wings" sortKey="wings" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Units" sortKey="units" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading buildings...
                  </td>
                </tr>
              ) : isSuperAdmin && societies.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Create a society first before adding blocks.
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No blocks found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.name}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.totalFloors}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row._count?.wings ?? 0}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row._count?.units ?? 0}
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-3 text-xs text-slate-500">
                      {row.description ?? '—'}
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
