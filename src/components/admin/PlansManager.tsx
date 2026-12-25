'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  PaginationBar,
  SortableHeader,
  TableSearchInput,
  useTableSort,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type BillingCycle = 'monthly' | 'yearly';
type PlanStatus = 'active' | 'inactive';

interface PlanRow {
  id: number;
  name: string;
  code: string;
  description: string | null;
  price: string | number;
  billingCycle: BillingCycle;
  maxUnits: number | null;
  maxBuildings: number | null;
  features: string | null;
  status: PlanStatus;
}

const STATUS_BADGE: Record<PlanStatus, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-slate-200 text-slate-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function PlansManager() {
  const [rows, setRows] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [filterCycle, setFilterCycle] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<PlanRow | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('0');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [maxUnits, setMaxUnits] = useState('');
  const [maxBuildings, setMaxBuildings] = useState('');
  const [features, setFeatures] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterCycle && r.billingCycle !== filterCycle) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.features ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, filterCycle, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: PlanRow,
        key: 'name' | 'code' | 'price' | 'billingCycle' | 'maxUnits' | 'status',
      ) => {
        if (key === 'price') return Number(row.price);
        if (key === 'maxUnits') return row.maxUnits ?? 0;
        return row[key];
      },
      [],
    ),
    { key: 'price', direction: 'asc' },
  );

  useEffect(() => {
    let active = true;
    apiRequest<PlanRow[]>('/subscription-plans', { headers: getAuthHeaders() })
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : 'Failed to load plans.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleStatusChange(id: number, status: PlanStatus) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<PlanRow>(`/subscription-plans/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update plan status.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: PlanRow) {
    const confirmed = window.confirm(`Delete plan "${row.name}"?`);
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/subscription-plans/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete plan.',
      );
    } finally {
      setSavingId(null);
    }
  }

  function openCreateModal() {
    setEditingRow(null);
    setFormError(null);
    setName('');
    setCode('');
    setDescription('');
    setPrice('0');
    setBillingCycle('monthly');
    setMaxUnits('');
    setMaxBuildings('');
    setFeatures('');
    setModalOpen(true);
  }

  function openEditModal(row: PlanRow) {
    setEditingRow(row);
    setFormError(null);
    setName(row.name);
    setCode(row.code);
    setDescription(row.description ?? '');
    setPrice(String(row.price));
    setBillingCycle(row.billingCycle);
    setMaxUnits(row.maxUnits ? String(row.maxUnits) : '');
    setMaxBuildings(row.maxBuildings ? String(row.maxBuildings) : '');
    setFeatures(row.features ?? '');
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || (!editingRow && !code.trim())) {
      setFormError('Plan name and code are required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price) || 0,
        billingCycle,
        maxUnits: maxUnits ? Number(maxUnits) : null,
        maxBuildings: maxBuildings ? Number(maxBuildings) : null,
        features: features.trim() || null,
      };

      if (editingRow) {
        const updated = await apiRequest<PlanRow>(
          `/subscription-plans/${editingRow.id}`,
          {
            method: 'PATCH',
            headers: getAuthHeaders(),
            body: JSON.stringify(payload),
          },
        );
        setRows((prev) =>
          prev.map((r) => (r.id === editingRow.id ? updated : r)),
        );
      } else {
        payload.code = code.trim().toUpperCase();
        const created = await apiRequest<PlanRow>('/subscription-plans', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setRows((prev) => [...prev, created]);
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save plan.',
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
            Subscription Plans
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure pricing tiers and usage limits offered to housing societies.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d655f]"
        >
          <i className="fi fi-rr-plus text-xs leading-none" />
          Add Plan
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <TableSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            table.setPage(1);
          }}
          placeholder="Search plan name, code, features..."
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">Cycle:</span>
          <select
            value={filterCycle}
            onChange={(e) => {
              setFilterCycle(e.target.value);
              table.setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
          >
            <option value="">All</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>
        </label>
      </div>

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
                <SortableHeader label="Plan" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Code" sortKey="code" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Price" sortKey="price" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Cycle" sortKey="billingCycle" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Limits" sortKey="maxUnits" sort={table.sort} onToggle={table.toggleSort} />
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
                    Loading subscription plans…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No subscription plans found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.name}
                      </div>
                      {row.description && (
                        <div className="text-xs text-slate-500">
                          {row.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {row.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      ₹ {Number(row.price).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {row.billingCycle}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.maxUnits ? `${row.maxUnits} units` : 'Unlimited units'}
                      {' • '}
                      {row.maxBuildings
                        ? `${row.maxBuildings} blocks`
                        : 'Unlimited blocks'}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            row.id,
                            e.target.value as PlanStatus,
                          )
                        }
                        className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE[row.status]}`}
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
                          onClick={() => openEditModal(row)}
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
                          Delete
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
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingRow ? 'Edit Plan' : 'Add Subscription Plan'}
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

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Plan Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Pro Society"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Code
                    </label>
                    <input
                      type="text"
                      required={!editingRow}
                      disabled={Boolean(editingRow)}
                      maxLength={40}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="e.g. PRO-MONTHLY"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short plan summary"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Billing Cycle
                    </label>
                    <select
                      value={billingCycle}
                      onChange={(e) =>
                        setBillingCycle(e.target.value as BillingCycle)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Max Units (optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={maxUnits}
                      onChange={(e) => setMaxUnits(e.target.value)}
                      placeholder="Leave blank for unlimited"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Max Blocks (optional)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={maxBuildings}
                      onChange={(e) => setMaxBuildings(e.target.value)}
                      placeholder="Leave blank for unlimited"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Features (comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={features}
                    onChange={(e) => setFeatures(e.target.value)}
                    placeholder="Billing, Complaints, Notices, Audit Logs"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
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
                    className="rounded-lg bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving…'
                      : editingRow
                        ? 'Save Changes'
                        : 'Create Plan'}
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
