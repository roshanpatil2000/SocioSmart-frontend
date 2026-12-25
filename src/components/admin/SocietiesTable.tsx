'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import {
  PaginationBar,
  SortableHeader,
  TableSearchInput,
  useTableSort,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';
import {
  societySchema,
  type SocietyFieldErrors,
  type SocietyFormValues,
} from '@/lib/validation/society';

type SocietyStatus = 'active' | 'inactive' | 'suspended';

interface PlanOption {
  id: number;
  name: string;
  code: string;
  status: string;
}

interface SocietyRow {
  id: number;
  name: string;
  code: string;
  registrationNo?: string | null;
  planId?: number | null;
  tagline: string | null;
  address: string;
  city: string;
  state: string;
  pincode: string;
  contactNumber: string;
  email: string;
  currency: string;
  currencySymbol: string;
  status: SocietyStatus;
  createdAt: string;
  plan?: { id: number; name: string; code: string } | null;
  _count?: { buildings: number; units: number; residents: number };
  admin?: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
  } | null;
}

const STATUS_OPTIONS: SocietyStatus[] = ['active', 'inactive', 'suspended'];

const STATUS_BADGE: Record<SocietyStatus, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-slate-200 text-slate-700',
  suspended: 'bg-red-100 text-red-700',
};

const EMPTY_FORM: SocietyFormValues = {
  name: '',
  code: '',
  registrationNo: '',
  planId: '',
  tagline: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  contactNumber: '',
  email: '',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function SocietiesTable() {
  const [rows, setRows] = useState<SocietyRow[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [viewRow, setViewRow] = useState<SocietyRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<SocietyRow | null>(null);
  const [form, setForm] = useState<SocietyFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<SocietyFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | SocietyStatus>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [search, setSearch] = useState('');

  const cities = useMemo(() => {
    const unique = new Set(rows.map((r) => r.city).filter(Boolean));
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (cityFilter && row.city !== cityFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        (row.registrationNo ?? '').toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.state.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.contactNumber.toLowerCase().includes(q) ||
        (row.admin?.name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, cityFilter, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (
        row: SocietyRow,
        key: 'id' | 'code' | 'name' | 'city' | 'units' | 'plan' | 'status',
      ) => {
        if (key === 'units') return row._count?.units ?? 0;
        if (key === 'plan') return row.plan?.name ?? '';
        return row[key];
      },
      [],
    ),
    { key: 'id', direction: 'desc' },
  );

  const hasFilters = Boolean(search || statusFilter !== 'all' || cityFilter);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [data, planList] = await Promise.all([
        apiRequest<SocietyRow[]>('/societies', { headers }),
        apiRequest<PlanOption[]>('/subscription-plans', { headers }),
      ]);
      setRows(data);
      setPlans(planList);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load societies.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();

    Promise.all([
      apiRequest<SocietyRow[]>('/societies', { headers }),
      apiRequest<PlanOption[]>('/subscription-plans', { headers }),
    ])
      .then(([data, planList]) => {
        if (!active) return;
        setRows(data);
        setPlans(planList);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError ? err.message : 'Failed to load societies.',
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

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
    setCityFilter('');
    table.setPage(1);
  }

  function openCreateModal() {
    setEditingRow(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(row: SocietyRow) {
    setEditingRow(row);
    setForm({
      name: row.name,
      code: row.code,
      registrationNo: row.registrationNo ?? '',
      planId: row.planId ? String(row.planId) : '',
      tagline: row.tagline ?? '',
      address: row.address,
      city: row.city,
      state: row.state,
      pincode: row.pincode,
      contactNumber: row.contactNumber,
      email: row.email,
    });
    setFieldErrors({});
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingRow(null);
    setFormError(null);
    setFieldErrors({});
  }

  function setField(key: keyof SocietyFormValues, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  async function updateStatus(id: number, status: SocietyStatus) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<SocietyRow>(`/societies/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      setRows((prev) => prev.map((row) => (row.id === id ? updated : row)));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update society status.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: SocietyRow) {
    const confirmed = window.confirm(
      `Delete society "${row.name}" (${row.code})? This will remove all associated buildings, units, and users.`,
    );
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/societies/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete society.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = societySchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: SocietyFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof SocietyFieldErrors | undefined;
        if (key && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const headers = getAuthHeaders();
      const planIdValue = parsed.data.planId ? Number(parsed.data.planId) : null;

      if (editingRow) {
        const updated = await apiRequest<SocietyRow>(
          `/societies/${editingRow.id}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              name: parsed.data.name,
              registrationNo: parsed.data.registrationNo || null,
              planId: planIdValue,
              tagline: parsed.data.tagline || undefined,
              address: parsed.data.address,
              city: parsed.data.city,
              state: parsed.data.state,
              pincode: parsed.data.pincode,
              contactNumber: parsed.data.contactNumber,
              email: parsed.data.email,
            }),
          },
        );
        setRows((prev) =>
          prev.map((row) => (row.id === editingRow.id ? updated : row)),
        );
      } else {
        const created = await apiRequest<SocietyRow>('/societies', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: parsed.data.name,
            code: parsed.data.code,
            registrationNo: parsed.data.registrationNo || undefined,
            planId: planIdValue ?? undefined,
            tagline: parsed.data.tagline || undefined,
            address: parsed.data.address,
            city: parsed.data.city,
            state: parsed.data.state,
            pincode: parsed.data.pincode,
            contactNumber: parsed.data.contactNumber,
            email: parsed.data.email,
          }),
        });
        setRows((prev) => [created, ...prev]);
      }

      closeModal();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save society.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass = (field: keyof SocietyFieldErrors) =>
    `w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 ${
      fieldErrors[field]
        ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-300 focus:border-[#0f766e] focus:ring-[#0f766e]/20'
    }`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Customer Societies
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Multi-tenant society registry, hierarchy counts, and subscription
            profiles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadRows()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-refresh text-xs leading-none"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-plus text-xs leading-none"
            />
            <span>Add New Society</span>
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

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <TableSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            table.setPage(1);
          }}
          placeholder="Search name, code, reg no, admin, email..."
        />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | SocietyStatus);
              table.setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="capitalize">
                {opt}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <span className="font-medium">City:</span>
          <select
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              table.setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[1020px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="ID" sortKey="id" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Society Details" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Code & Reg No" sortKey="code" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Location" sortKey="city" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Structure" sortKey="units" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Active Plan" sortKey="plan" sort={table.sort} onToggle={table.toggleSort} />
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
                    Loading societies...
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No societies found matching your search criteria.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-600">
                      #{row.id}
                    </td>
                    <td className="max-w-[220px] px-4 py-3">
                      <div className="truncate font-bold text-slate-900" title={row.name}>
                        {row.name}
                      </div>
                      {row.tagline && (
                        <div className="truncate text-xs text-slate-500" title={row.tagline}>
                          {row.tagline}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded bg-[#0f766e]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#0f766e]">
                        {row.code}
                      </span>
                      {row.registrationNo && (
                        <div className="mt-1 text-xs text-slate-500">
                          {row.registrationNo}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">
                        {row.city}, {row.state}
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.pincode}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      <div className="text-slate-800">
                        <strong>{row._count?.buildings ?? 0}</strong> Blocks
                        {' • '}
                        <strong>{row._count?.units ?? 0}</strong> Units
                      </div>
                      <div className="text-slate-500">
                        {row._count?.residents ?? 0} Residents
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {row.plan ? (
                        <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                          {row.plan.name}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void updateStatus(
                            row.id,
                            e.target.value as SocietyStatus,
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
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Link
                          href="/society"
                          title="Open Society Portal"
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0f766e] px-3 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-arrow-up-right-from-square text-[10px] leading-none"
                          />
                          <span>Open Society</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setViewRow(row)}
                          title="View Details"
                          aria-label="View details"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-eye text-xs leading-none"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          title="Edit Society"
                          aria-label="Edit society"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-edit text-xs leading-none"
                          />
                        </button>
                        <button
                          type="button"
                          disabled={savingId === row.id}
                          onClick={() => void handleDelete(row)}
                          title="Delete Society"
                          aria-label="Delete society"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-trash text-xs leading-none"
                          />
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

      {/* View Details Modal */}
      {viewRow &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setViewRow(null)}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#0f766e]/15 px-2.5 py-0.5 font-mono text-xs font-bold text-[#0f766e]">
                      {viewRow.code}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[viewRow.status]}`}
                    >
                      {viewRow.status}
                    </span>
                    {viewRow.plan && (
                      <span className="inline-flex items-center rounded-full border border-transparent bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                        {viewRow.plan.name}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {viewRow.name}
                  </h2>
                  {viewRow.tagline && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {viewRow.tagline}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setViewRow(null)}
                  aria-label="Close modal"
                  className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-cross-small text-xl leading-none"
                  />
                </button>
              </div>

              {/* Body */}
              <div className="space-y-5 px-6 py-5">
                {/* Community Structure Breakdown */}
                <div>
                  <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Community Structure
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3.5">
                      <i
                        aria-hidden="true"
                        className="fi fi-rr-building mb-1.5 inline-block text-sm text-[#0f766e]"
                      />
                      <div className="text-2xl font-extrabold leading-none text-slate-900">
                        {viewRow._count?.buildings ?? 0}
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium text-slate-500">
                        Blocks
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3.5">
                      <i
                        aria-hidden="true"
                        className="fi fi-rr-home mb-1.5 inline-block text-sm text-[#0f766e]"
                      />
                      <div className="text-2xl font-extrabold leading-none text-slate-900">
                        {viewRow._count?.units ?? 0}
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium text-slate-500">
                        Total Units
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3.5">
                      <i
                        aria-hidden="true"
                        className="fi fi-rr-users mb-1.5 inline-block text-sm text-[#0f766e]"
                      />
                      <div className="text-2xl font-extrabold leading-none text-slate-900">
                        {viewRow._count?.residents ?? 0}
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium text-slate-500">
                        Active Residents
                      </div>
                    </div>
                  </div>
                </div>

                {/* Registration & Office Details */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Society &amp; Office Details
                  </div>
                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-document text-[11px] leading-none"
                        />
                        <span>Registration Number</span>
                      </div>
                      <div className="mt-1 font-medium text-slate-900">
                        {viewRow.registrationNo || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-credit-card text-[11px] leading-none"
                        />
                        <span>Subscription Plan</span>
                      </div>
                      <div className="mt-1 font-medium text-[#0f766e]">
                        {viewRow.plan?.name ?? 'No plan assigned'}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-marker text-[11px] leading-none"
                        />
                        <span>Official Address</span>
                      </div>
                      <div className="mt-1 leading-relaxed text-slate-800">
                        {viewRow.address}, {viewRow.city}, {viewRow.state} -{' '}
                        {viewRow.pincode}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-phone-call text-[11px] leading-none"
                        />
                        <span>Office Phone</span>
                      </div>
                      <div className="mt-1 text-slate-800">
                        {viewRow.contactNumber}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-envelope text-[11px] leading-none"
                        />
                        <span>Official Email</span>
                      </div>
                      <div className="mt-1 break-all text-slate-800">
                        {viewRow.email}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Assigned Administrator Card */}
                <div className="rounded-xl border border-[#0f766e]/30 bg-[#0f766e]/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/15 text-[#0f766e]">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-user text-sm leading-none"
                        />
                      </span>
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Assigned Administrator
                        </div>
                        <div className="text-sm font-bold text-[#0f766e]">
                          {viewRow.admin?.name ?? 'No admin assigned'}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 border-t border-[#0f766e]/15 pt-3 text-sm sm:grid-cols-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-phone-call text-[11px] leading-none"
                        />
                        <span>Admin Login Phone</span>
                      </div>
                      <div className="mt-1 text-slate-800">
                        {viewRow.admin?.phone || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-envelope text-[11px] leading-none"
                        />
                        <span>Admin Login Email</span>
                      </div>
                      <div className="mt-1 break-all text-slate-800">
                        {viewRow.admin?.email || '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewRow;
                    setViewRow(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
                >
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-edit text-[11px] leading-none"
                  />
                  <span>Edit Society</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewRow(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Create / Edit Modal */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeModal}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-md p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>

              <h2 className="text-lg font-bold text-slate-900">
                {editingRow ? `Edit ${editingRow.name}` : 'Add New Society'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {editingRow
                  ? 'Update society registration, plan, contact, and address details.'
                  : 'Create a new isolated tenant society on the platform.'}
              </p>

              {formError && (
                <div
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-4 space-y-1.5" noValidate>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Society Name *
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setField('name', e.target.value)}
                      placeholder="e.g. Acme Heights"
                      className={inputClass('name')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.name ?? ''}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Code *
                    </label>
                    <input
                      type="text"
                      value={form.code}
                      disabled={Boolean(editingRow)}
                      onChange={(e) => setField('code', e.target.value)}
                      placeholder="e.g. ACM-MUM"
                      className={`${inputClass('code')} disabled:bg-slate-100 disabled:text-slate-500`}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.code ?? ''}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Registration No
                    </label>
                    <input
                      type="text"
                      value={form.registrationNo ?? ''}
                      onChange={(e) =>
                        setField('registrationNo', e.target.value)
                      }
                      placeholder="e.g. MH/MUM/HSG/2026/001"
                      className={inputClass('registrationNo')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.registrationNo ?? ''}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Subscription Plan
                    </label>
                    <select
                      value={form.planId ?? ''}
                      onChange={(e) => setField('planId', e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
                    >
                      <option value="">No plan assigned</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600" />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={form.tagline ?? ''}
                    onChange={(e) => setField('tagline', e.target.value)}
                    placeholder="Optional short tagline"
                    className={inputClass('tagline')}
                  />
                  <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                    {fieldErrors.tagline ?? ''}
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Address *
                  </label>
                  <textarea
                    rows={2}
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    placeholder="Street address"
                    className={inputClass('address')}
                  />
                  <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                    {fieldErrors.address ?? ''}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      City *
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setField('city', e.target.value)}
                      placeholder="Mumbai"
                      className={inputClass('city')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.city ?? ''}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      State *
                    </label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setField('state', e.target.value)}
                      placeholder="Maharashtra"
                      className={inputClass('state')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.state ?? ''}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Pincode *
                    </label>
                    <input
                      type="text"
                      value={form.pincode}
                      onChange={(e) => setField('pincode', e.target.value)}
                      placeholder="400053"
                      className={inputClass('pincode')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.pincode ?? ''}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Contact Number *
                    </label>
                    <input
                      type="tel"
                      value={form.contactNumber}
                      onChange={(e) =>
                        setField('contactNumber', e.target.value)
                      }
                      placeholder="+91 98000 11111"
                      className={inputClass('contactNumber')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.contactNumber ?? ''}
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setField('email', e.target.value)}
                      placeholder="office@society.example"
                      className={inputClass('email')}
                    />
                    <p className="mt-0.5 min-h-[16px] text-[11px] leading-4 text-red-600">
                      {fieldErrors.email ?? ''}
                    </p>
                  </div>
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
                        : 'Create Society'}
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
