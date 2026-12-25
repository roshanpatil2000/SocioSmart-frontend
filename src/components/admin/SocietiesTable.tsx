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
import {
  societySchema,
  type SocietyFieldErrors,
  type SocietyFormValues,
} from '@/lib/validation/society';

type SocietyStatus = 'active' | 'inactive' | 'suspended';

interface SocietyRow {
  id: number;
  name: string;
  code: string;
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
  tagline: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  contactNumber: '',
  email: '',
};

export function SocietiesTable() {
  const [rows, setRows] = useState<SocietyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<SocietyRow | null>(null);
  const [form, setForm] = useState<SocietyFormValues>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<SocietyFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | SocietyStatus>('all');
  const [search, setSearch] = useState('');

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.state.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q)
      );
    });
  }, [rows, statusFilter, search]);

  const table = useTableSort(
    filteredRows,
    useCallback((row: SocietyRow, key: 'code' | 'name' | 'city' | 'email' | 'status') => {
      return row[key];
    }, []),
    { key: 'name', direction: 'asc' },
  );

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const data = await apiRequest<SocietyRow[]>('/societies', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setRows(data);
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
    const token = getToken();

    apiRequest<SocietyRow[]>('/societies', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((data) => {
        if (active) setRows(data);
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
      const token = getToken();
      const updated = await apiRequest<SocietyRow>(`/societies/${id}`, {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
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
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      if (editingRow) {
        // Code is immutable after creation per backend UpdateSocietyDto.
        const updated = await apiRequest<SocietyRow>(
          `/societies/${editingRow.id}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              name: parsed.data.name,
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
            Societies
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create and manage customer housing societies across the platform.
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
            <span>Add Society</span>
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

      {/* Search & Status Filter */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <TableSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            table.setPage(1);
          }}
          placeholder="Search name, code, city, email..."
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
            <option value="all">All</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt} className="capitalize">
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <SortableHeader label="Code" sortKey="code" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Society" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Location" sortKey="city" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Contact" sortKey="email" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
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
                    Loading societies...
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No societies found.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {row.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {row.name}
                      </div>
                      {row.tagline && (
                        <div className="text-xs text-slate-500">
                          {row.tagline}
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
                    <td className="px-4 py-3">
                      <div className="text-xs text-slate-700">{row.email}</div>
                      <div className="text-xs text-slate-500">
                        {row.contactNumber}
                      </div>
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

      {/* Create / Edit Modal */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={closeModal}
          >
            <div
              className="relative max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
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
                  ? 'Update society contact and address details.'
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

              <form onSubmit={handleSubmit} className="mt-4 space-y-3" noValidate>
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
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.name}
                      </p>
                    )}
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
                    {fieldErrors.code && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.code}
                      </p>
                    )}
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
                  {fieldErrors.tagline && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.tagline}
                    </p>
                  )}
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
                  {fieldErrors.address && (
                    <p className="mt-1 text-xs text-red-600">
                      {fieldErrors.address}
                    </p>
                  )}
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
                    {fieldErrors.city && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.city}
                      </p>
                    )}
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
                    {fieldErrors.state && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.state}
                      </p>
                    )}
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
                    {fieldErrors.pincode && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.pincode}
                      </p>
                    )}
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
                    {fieldErrors.contactNumber && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.contactNumber}
                      </p>
                    )}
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
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-red-600">
                        {fieldErrors.email}
                      </p>
                    )}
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
