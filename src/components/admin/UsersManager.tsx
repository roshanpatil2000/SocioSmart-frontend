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
import { getStoredUser, getToken } from '@/lib/auth';

type UserStatus = 'active' | 'inactive';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
}

interface RoleOption {
  id: number;
  name: string;
  displayName: string;
}

interface UserRow {
  id: number;
  societyId: number | null;
  name: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  lastLogin: string | null;
  role: { id: number; name: string; displayName: string };
  society: { id: number; name: string; code: string } | null;
}

const STATUS_BADGE: Record<UserStatus, string> = {
  active: 'bg-green-100 text-green-800',
  inactive: 'bg-slate-200 text-slate-700',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function UsersManager() {
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [filterSocietyId, setFilterSocietyId] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<UserRow[]>([]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        (row.phone ?? '').toLowerCase().includes(q) ||
        row.role.displayName.toLowerCase().includes(q) ||
        (row.society?.name ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  const table = useTableSort(
    filteredRows,
    useCallback(
      (row: UserRow, key: 'name' | 'role' | 'society' | 'status') => {
        if (key === 'role') return row.role.displayName;
        if (key === 'society') return row.society?.name ?? '';
        return row[key];
      },
      [],
    ),
    { key: 'name', direction: 'asc' },
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<UserRow | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [roleName, setRoleName] = useState('resident');
  const [societyId, setSocietyId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(
    async (socId: string, role: string, status: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (socId) params.set('societyId', socId);
        if (role) params.set('role', role);
        if (status) params.set('status', status);
        const query = params.toString() ? `?${params.toString()}` : '';
        const data = await apiRequest<UserRow[]>(`/users${query}`, {
          headers: getAuthHeaders(),
        });
        setRows(data);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Failed to load users.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    const stored = getStoredUser();
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentUserId(stored.id);
    }

    const headers = getAuthHeaders();
    Promise.all([
      apiRequest<SocietyOption[]>('/societies', { headers }),
      apiRequest<RoleOption[]>('/users/roles', { headers }),
      apiRequest<UserRow[]>('/users', { headers }),
    ])
      .then(([socList, roleList, userList]) => {
        if (!active) return;
        setSocieties(socList);
        setRoles(roleList);
        setRows(userList);
        if (socList[0]) setSocietyId(String(socList[0].id));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : 'Failed to load users.',
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleStatusChange(id: number, status: UserStatus) {
    setSavingId(id);
    setError(null);
    try {
      const updated = await apiRequest<UserRow>(`/users/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status }),
      });
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update status.',
      );
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(row: UserRow) {
    const confirmed = window.confirm(
      `Delete user ${row.name} (${row.email})? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setSavingId(row.id);
    setError(null);
    try {
      await apiRequest(`/users/${row.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to delete user.',
      );
    } finally {
      setSavingId(null);
    }
  }

  function openCreateModal() {
    setEditingRow(null);
    setFormError(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    const defaultRole =
      roles.find((r) => r.name === 'resident')?.name ?? roles[0]?.name ?? 'resident';
    setRoleName(defaultRole);
    setSocietyId(filterSocietyId || (societies[0] ? String(societies[0].id) : ''));
    setModalOpen(true);
  }

  function openEditModal(row: UserRow) {
    setEditingRow(row);
    setFormError(null);
    setName(row.name);
    setEmail(row.email);
    setPhone(row.phone ?? '');
    setPassword('');
    setRoleName(row.role.name);
    setSocietyId(row.societyId ? String(row.societyId) : '');
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (editingRow) {
        const payload: Record<string, unknown> = {
          name: name.trim(),
          phone: phone.trim(),
          roleName,
        };
        if (password) {
          payload.password = password;
        }
        const updated = await apiRequest<UserRow>(`/users/${editingRow.id}`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setRows((prev) =>
          prev.map((r) => (r.id === editingRow.id ? updated : r)),
        );
      } else {
        if (password.length < 8) {
          setFormError('Password must be at least 8 characters.');
          setSubmitting(false);
          return;
        }
        const payload: Record<string, unknown> = {
          name: name.trim(),
          email: email.trim(),
          password,
          roleName,
        };
        if (phone.trim()) payload.phone = phone.trim();
        if (roleName !== 'super_admin') {
          if (!societyId) {
            setFormError('Please select a society for this user.');
            setSubmitting(false);
            return;
          }
          payload.societyId = Number(societyId);
        }
        const created = await apiRequest<UserRow>('/users', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setRows((prev) => [created, ...prev]);
      }

      setModalOpen(false);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to save user.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  const hasFilters = Boolean(
    search.trim() || filterSocietyId || filterRole || filterStatus,
  );

  function resetFilters() {
    setSearch('');
    setFilterSocietyId('');
    setFilterRole('');
    setFilterStatus('');
    table.setPage(1);
    void loadUsers('', '', '');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Global Users</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create and manage user accounts across all housing societies.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="rounded-full border border-transparent bg-[#0f766e]/15 px-3 py-1 text-xs font-semibold text-[#0f766e]">
            {filteredRows.length}{' '}
            {filteredRows.length === 1 ? 'User' : 'Users'}
          </span>
          <span className="rounded-full border border-transparent bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
            {societies.length}{' '}
            {societies.length === 1 ? 'Society' : 'Societies'}
          </span>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0d655f]"
          >
            <i className="fi fi-rr-user-add text-xs leading-none" />
            Add User
          </button>
        </div>
      </div>

      {/* Filters (2-line label + control layout) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Search User
            </label>
            <TableSearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                table.setPage(1);
              }}
              placeholder="Search by name, email, phone or society..."
              className="w-full"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Society
            </label>
            <select
              value={filterSocietyId}
              onChange={(e) => {
                const next = e.target.value;
                setFilterSocietyId(next);
                table.setPage(1);
                void loadUsers(next, filterRole, filterStatus);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
            >
              <option value="">All Societies</option>
              {societies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Role
            </label>
            <select
              value={filterRole}
              onChange={(e) => {
                const next = e.target.value;
                setFilterRole(next);
                table.setPage(1);
                void loadUsers(filterSocietyId, next, filterStatus);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
            >
              <option value="">All Roles</option>
              {roles.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.displayName}
                </option>
              ))}
            </select>
          </div>

          <div className={hasFilters ? 'md:col-span-2' : 'md:col-span-3'}>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              value={filterStatus}
              onChange={(e) => {
                const next = e.target.value;
                setFilterStatus(next);
                table.setPage(1);
                void loadUsers(filterSocietyId, filterRole, next);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {hasFilters && (
            <div className="md:col-span-1">
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-refresh text-xs leading-none"
                />
                <span>Reset</span>
              </button>
            </div>
          )}
        </div>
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
                <SortableHeader label="User" sortKey="name" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Role" sortKey="role" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Society" sortKey="society" sort={table.sort} onToggle={table.toggleSort} />
                <SortableHeader label="Status" sortKey="status" sort={table.sort} onToggle={table.toggleSort} />
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Loading users…
                  </td>
                </tr>
              ) : table.paginatedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                table.paginatedRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {row.name}
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          #{row.id}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {row.email}
                        {row.phone ? ` • ${row.phone}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.role.displayName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {row.society ? (
                        <>
                          {row.society.name}{' '}
                          <span className="text-xs text-slate-400">
                            ({row.society.code})
                          </span>
                        </>
                      ) : (
                        <span className="rounded bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800">
                          Platform (Global)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={savingId === row.id}
                        onChange={(e) =>
                          void handleStatusChange(
                            row.id,
                            e.target.value as UserStatus,
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize focus:outline-none ${STATUS_BADGE[row.status]}`}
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
                          disabled={
                            savingId === row.id || currentUserId === row.id
                          }
                          onClick={() => void handleDelete(row)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          title={
                            currentUserId === row.id
                              ? 'Cannot delete your own account'
                              : 'Delete user'
                          }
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
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingRow ? 'Edit User' : 'Add User'}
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

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Roshan Patil"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {!editingRow && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="user@societymanagement.example"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Phone (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role
                  </label>
                  <select
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    {roles.map((r) => (
                      <option key={r.name} value={r.name}>
                        {r.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                {!editingRow && roleName !== 'super_admin' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Society
                    </label>
                    <select
                      value={societyId}
                      onChange={(e) => setSocietyId(e.target.value)}
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      {societies.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {editingRow
                      ? 'Reset Password (optional, min 8 chars)'
                      : 'Password (min 8 chars)'}
                  </label>
                  <input
                    type="password"
                    required={!editingRow}
                    minLength={editingRow ? undefined : 8}
                    maxLength={100}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      editingRow ? 'Leave blank to keep current' : '••••••••'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {submitting
                      ? 'Saving…'
                      : editingRow
                        ? 'Save Changes'
                        : 'Create User'}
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
