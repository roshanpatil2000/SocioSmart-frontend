'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { SkeletonPage } from '@/components/common/Loaders';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
  chairmanPermissions?: Record<string, boolean> | null;
}

interface BuildingRow {
  id: number;
  societyId: number;
  name: string;
  totalFloors: number;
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

interface UserOption {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  role: { name: string; displayName: string };
}

interface AssignmentRow {
  id: number;
  societyId: number;
  userId: number;
  buildingId: number | null;
  wingId: number | null;
  designation: string | null;
  status: 'active' | 'inactive';
  user: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    role: { name: string; displayName: string };
  };
  building: { id: number; name: string } | null;
  wing?: { id: number; name: string } | null;
}

type PermissionKey =
  | 'viewBlockMembers'
  | 'viewFlatInfo'
  | 'viewMaintenance'
  | 'viewPendingDues'
  | 'viewComplaints'
  | 'viewNotices'
  | 'viewFinancialSummary';

const PERMISSION_ITEMS: {
  key: PermissionKey;
  label: string;
  description: string;
}[] = [
  {
    key: 'viewBlockMembers',
    label: 'View Block Members',
    description: 'Directory and occupancy of residents in assigned block',
  },
  {
    key: 'viewFlatInfo',
    label: 'View Flat Information',
    description: 'Flat inventory, layout and status within block',
  },
  {
    key: 'viewMaintenance',
    label: 'View Maintenance',
    description: 'Maintenance billing, collections, and records for block',
  },
  {
    key: 'viewPendingDues',
    label: 'View Pending Dues',
    description: 'Outstanding dues, arrears and payment status per flat',
  },
  {
    key: 'viewComplaints',
    label: 'View Complaints',
    description: 'Complaints and tickets filed by block residents',
  },
  {
    key: 'viewNotices',
    label: 'View Notices',
    description: 'Society announcements and community broadcast notices',
  },
  {
    key: 'viewFinancialSummary',
    label: 'View Financial Summary',
    description: 'Financial metrics, collection summaries, and outstanding totals',
  },
];

const DEFAULT_PERMISSIONS: Record<PermissionKey, boolean> = {
  viewBlockMembers: true,
  viewFlatInfo: true,
  viewMaintenance: true,
  viewPendingDues: true,
  viewComplaints: true,
  viewNotices: true,
  viewFinancialSummary: true,
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function ChairmenManager() {
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState('');
  const [societyName, setSocietyName] = useState('');
  const [societyCode, setSocietyCode] = useState('');
  const [buildings, setBuildings] = useState<BuildingRow[]>([]);
  const [occupiedByBuilding, setOccupiedByBuilding] = useState<Record<number, number>>({});
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Assign / Change modal state
  const [modalBuilding, setModalBuilding] = useState<BuildingRow | null>(null);
  const [existingAssignment, setExistingAssignment] = useState<AssignmentRow | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [formBuildingId, setFormBuildingId] = useState('');
  const [formWings, setFormWings] = useState<{ id: number; name: string }[]>([]);
  const [formWingId, setFormWingId] = useState('');
  const [designation, setDesignation] = useState('Chairman');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadWingsForBuilding = useCallback(async (bId: string) => {
    if (!bId) {
      setFormWings([]);
      return;
    }
    try {
      const wList = await apiRequest<{ id: number; name: string }[]>(
        `/wings?buildingId=${bId}`,
        { headers: getAuthHeaders() },
      );
      setFormWings(wList);
    } catch {
      setFormWings([]);
    }
  }, []);

  // Chairman Access permissions state
  const [permissions, setPermissions] = useState<Record<PermissionKey, boolean>>(DEFAULT_PERMISSIONS);
  const [savingPerms, setSavingPerms] = useState(false);
  const [permSavedMsg, setPermSavedMsg] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AssignmentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await apiRequest(`/building-assignments/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      setDeleteTarget(null);
      await loadData(selectedSocietyId);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to remove chairman assignment.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  const loadData = useCallback(async (socId: string) => {
    setLoading(true);
    setError(null);
    const headers = getAuthHeaders();
    try {
      const qs = socId ? `?societyId=${socId}` : '';
      const [socRes, bList, aList, uList] = await Promise.all([
        socId
          ? apiRequest<SocietyOption>(`/societies/${socId}`, { headers }).catch(() => null)
          : Promise.resolve(null),
        apiRequest<BuildingRow[]>(`/buildings${qs}`, { headers }),
        apiRequest<AssignmentRow[]>(`/building-assignments${qs}`, { headers }),
        apiRequest<UserOption[]>(`/users?status=active`, { headers }).catch(() => []),
      ]);

      if (socRes) {
        setSocietyName(socRes.name);
        setSocietyCode(socRes.code);
        if (socRes.chairmanPermissions) {
          setPermissions({
            ...DEFAULT_PERMISSIONS,
            ...socRes.chairmanPermissions,
          });
        } else {
          setPermissions(DEFAULT_PERMISSIONS);
        }
      }
      setBuildings(bList);
      setAssignments(aList);
      setUsers(uList);

      const occMap: Record<number, number> = {};
      await Promise.all(
        bList.map(async (b) => {
          try {
            const units = await apiRequest<UnitSummary[]>(`/units?buildingId=${b.id}`, {
              headers,
            });
            occMap[b.id] = units.filter(
              (u) => (u.status ?? '').toLowerCase() === 'occupied',
            ).length;
          } catch {
            occMap[b.id] = 0;
          }
        }),
      );
      setOccupiedByBuilding(occMap);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to load chairmen data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const user = getStoredUser();
    if (!user) return;
    const headers = getAuthHeaders();

    if (user.role === ROLES.SUPER_ADMIN) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsSuperAdmin(true);
      apiRequest<SocietyOption[]>('/societies', { headers })
        .then((socList) => {
          if (!active) return;
          setSocieties(socList);
          const params = new URLSearchParams(window.location.search);
          const preferredId =
            params.get('id') ??
            params.get('societyId') ??
            localStorage.getItem('sm_admin_society_id') ??
            '';
          const initialSoc =
            socList.find((s) => String(s.id) === preferredId) ?? socList[0];
          const socId = initialSoc ? String(initialSoc.id) : '';
          setSelectedSocietyId(socId);
          if (initialSoc) {
            setSocietyName(initialSoc.name);
            setSocietyCode(initialSoc.code);
          }
          if (socId) {
            void loadData(socId);
          } else {
            setLoading(false);
          }
        })
        .catch(() => {
          if (active) setLoading(false);
        });
    } else {
      const socId = user.societyId ? String(user.societyId) : '';
      setSelectedSocietyId(socId);
      void loadData(socId);
    }

    return () => {
      active = false;
    };
  }, [loadData]);

  const chairmanByBuilding = useMemo(() => {
    const map: Record<number, AssignmentRow> = {};
    const societyWide = assignments.find(
      (a) => a.status === 'active' && (a.buildingId === null || a.buildingId === undefined),
    );
    for (const b of buildings) {
      const direct = assignments.find(
        (a) => a.status === 'active' && a.buildingId === b.id,
      );
      if (direct) {
        map[b.id] = direct;
      } else if (societyWide) {
        map[b.id] = societyWide;
      }
    }
    return map;
  }, [assignments, buildings]);

  const activeChairmenCount = useMemo(
    () => buildings.filter((b) => Boolean(chairmanByBuilding[b.id])).length,
    [buildings, chairmanByBuilding],
  );

  const unassignedBlocksCount = Math.max(0, buildings.length - activeChairmenCount);

  function openAssignModal(building: BuildingRow) {
    const current = chairmanByBuilding[building.id] ?? null;
    setModalBuilding(building);
    setExistingAssignment(current);
    setSelectedUserId(current ? String(current.userId) : '');
    const initialBId = current
      ? current.buildingId
        ? String(current.buildingId)
        : ''
      : String(building.id);
    setFormBuildingId(initialBId);
    setFormWingId(current?.wingId ? String(current.wingId) : '');
    setDesignation(current?.designation ?? 'Chairman');
    setFormError(null);
    void loadWingsForBuilding(initialBId);
  }

  async function handleSaveAssignment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modalBuilding || !selectedUserId) {
      setFormError('Please select a resident.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const headers = getAuthHeaders();
    const targetBuildingId = formBuildingId ? Number(formBuildingId) : null;
    const targetWingId = targetBuildingId && formWingId ? Number(formWingId) : null;
    try {
      if (existingAssignment) {
        if (Number(selectedUserId) === existingAssignment.userId) {
          await apiRequest(`/building-assignments/${existingAssignment.id}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              buildingId: targetBuildingId,
              wingId: targetWingId,
              designation: designation.trim() || 'Chairman',
              status: 'active',
            }),
          });
        } else {
          await apiRequest(`/building-assignments/${existingAssignment.id}`, {
            method: 'DELETE',
            headers,
          });
          await apiRequest('/building-assignments', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              userId: Number(selectedUserId),
              buildingId: targetBuildingId,
              wingId: targetWingId,
              designation: designation.trim() || 'Chairman',
            }),
          });
        }
      } else {
        await apiRequest('/building-assignments', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            userId: Number(selectedUserId),
            buildingId: targetBuildingId,
            wingId: targetWingId,
            designation: designation.trim() || 'Chairman',
          }),
        });
      }
      setModalBuilding(null);
      await loadData(selectedSocietyId);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Failed to assign chairman.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSavePermissions() {
    if (!selectedSocietyId) return;
    setSavingPerms(true);
    setPermSavedMsg(null);
    setError(null);
    try {
      await apiRequest(`/societies/${selectedSocietyId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ chairmanPermissions: permissions }),
      });
      setPermSavedMsg('Chairman permissions saved.');
      setTimeout(() => setPermSavedMsg(null), 2500);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to save chairman permissions.',
      );
    } finally {
      setSavingPerms(false);
    }
  }

  if (loading) return <SkeletonPage />;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {societyCode && (
              <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#14b8a6]">
                {societyCode}
              </span>
            )}
            <span className="font-medium text-slate-500">
              {societyName || 'Active Society'}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Block Chairmen
          </h1>
          <p className="text-sm text-slate-500">
            Assign and oversee leadership representatives for each residential block.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && societies.length > 1 && (
            <select
              value={selectedSocietyId}
              aria-label="Select society"
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedSocietyId(nextId);
                void loadData(nextId);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-[#0f766e]"
            >
              {societies.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          )}
          <Link href="/society/buildings">
            <Button
              variant="secondary"
              leftIcon={
                <i aria-hidden="true" className="fi fi-rr-building text-xs leading-none" />
              }
            >
              View Blocks
            </Button>
          </Link>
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

      {/* Role Hierarchy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/15 text-[#14b8a6]">
            <i aria-hidden="true" className="fi fi-rr-users-alt text-base leading-none" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              Role Hierarchy Level 3: Block Chairmen
            </p>
            <p className="text-xs text-slate-500">
              A Block Chairman is selected from eligible residents and assigned to exactly one block with server-side data isolation.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-700">
          Society Admin Access
        </span>
      </div>

      {/* 3 KPI Tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SpotlightCard className="flex items-start justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Total Blocks
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {buildings.length}
            </p>
            <p className="mt-1 text-xs font-medium text-[#14b8a6]">
              In {societyName || 'Active Society'}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#14b8a6]">
            <i aria-hidden="true" className="fi fi-rr-building text-sm leading-none" />
          </div>
        </SpotlightCard>

        <SpotlightCard className="flex items-start justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Active Chairmen
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-500">
              {activeChairmenCount}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-500">
              Assigned leadership
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-emerald-500">
            <i aria-hidden="true" className="fi fi-rr-check text-sm leading-none" />
          </div>
        </SpotlightCard>

        <SpotlightCard className="flex items-start justify-between p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Unassigned Blocks
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {unassignedBlocksCount}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-500">
              {unassignedBlocksCount === 0 ? 'Fully covered' : 'Needs assignment'}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-amber-500">
            <i aria-hidden="true" className="fi fi-rr-exclamation text-sm leading-none" />
          </div>
        </SpotlightCard>
      </div>

      {/* Block Leadership Roster */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <i aria-hidden="true" className="fi fi-rr-users-alt text-sm leading-none text-[#14b8a6]" />
            <h2 className="text-sm font-bold text-slate-900">
              Block Leadership Roster
            </h2>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setExistingAssignment(null);
              setModalBuilding(buildings[0] ?? { id: 0, societyId: Number(selectedSocietyId || 0), name: 'Entire Society', totalFloors: 0 });
              setSelectedUserId('');
              setFormBuildingId('');
              setFormWingId('');
              setFormWings([]);
              setDesignation('Chairman');
              setFormError(null);
            }}
            leftIcon={<i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />}
          >
            Add Chairman
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Scope</th>
                <th className="px-5 py-3">Chairman Name</th>
                <th className="px-5 py-3">Contact Email &amp; Phone</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                    No chairmen assigned yet. Click <span className="font-semibold text-slate-700">Add Chairman</span> to assign one.
                  </td>
                </tr>
              ) : (
                assignments.map((a) => {
                  const initial = a.user.name?.charAt(0).toUpperCase() ?? '?';
                  const scopeLabel = !a.building
                    ? 'Entire Society'
                    : a.wing
                      ? `${a.building.name} • ${a.wing.name}`
                      : a.building.name;

                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{scopeLabel}</div>
                        <div className="text-xs text-slate-500">
                          {!a.building
                            ? 'Society level'
                            : a.wing
                              ? 'Wing level'
                              : 'Entire building'}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-bold text-white">
                            {initial}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">
                              {a.user.name}
                              {a.designation ? ` (${a.designation})` : ' (Chairman)'}
                            </div>
                            <span className="mt-0.5 inline-block rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-sky-700">
                              {!a.building ? 'Society Level' : 'Block Chairman'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <div className="space-y-0.5">
                          <a
                            href={`mailto:${a.user.email}`}
                            className="block font-medium text-slate-700 hover:text-[#14b8a6] hover:underline"
                          >
                            {a.user.email}
                          </a>
                          <div className="text-slate-500">
                            {a.user.phone || '—'}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={
                            a.status === 'active'
                              ? 'rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700'
                              : 'rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700'
                          }
                        >
                          {a.status === 'active' ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setExistingAssignment(a);
                              setModalBuilding(
                                a.building
                                  ? buildings.find((b) => b.id === a.building!.id) ?? {
                                      id: a.building.id,
                                      societyId: a.societyId,
                                      name: a.building.name,
                                      totalFloors: 0,
                                    }
                                  : {
                                      id: 0,
                                      societyId: a.societyId,
                                      name: 'Entire Society',
                                      totalFloors: 0,
                                    },
                              );
                              setSelectedUserId(String(a.userId));
                              const bId = a.buildingId ? String(a.buildingId) : '';
                              setFormBuildingId(bId);
                              setFormWingId(a.wingId ? String(a.wingId) : '');
                              setDesignation(a.designation ?? 'Chairman');
                              setFormError(null);
                              void loadWingsForBuilding(bId);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="icon"
                            aria-label={`Remove ${a.user.name}`}
                            onClick={() => setDeleteTarget(a)}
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

      {/* Chairman Access Permissions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2">
            <i aria-hidden="true" className="fi fi-rr-shield-check text-base leading-none text-[#14b8a6]" />
            <h2 className="text-base font-bold text-slate-900">
              Chairman Access
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Configure what information and modules Block Chairmen are authorized to view within your society. Features disabled by Super Admin cannot be enabled here.
          </p>
        </div>

        <div className="mt-4 space-y-2.5">
          {PERMISSION_ITEMS.map((item) => {
            const enabled = permissions[item.key];
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {item.label}
                    </span>
                    <span
                      className={
                        enabled
                          ? 'rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700'
                          : 'rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600'
                      }
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.label}
                  onClick={() =>
                    setPermissions((prev) => ({
                      ...prev,
                      [item.key]: !prev[item.key],
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                    enabled ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
          {permSavedMsg && (
            <span className="text-xs font-semibold text-emerald-600">
              {permSavedMsg}
            </span>
          )}
          <Button onClick={() => void handleSavePermissions()} loading={savingPerms} disabled={savingPerms}>
            Save Chairman Permissions
          </Button>
        </div>
      </div>

      {/* Assign / Change Chairman Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Remove Chairman"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.user.name} from their chairman assignment?`
            : ''
        }
        confirmLabel="Remove"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      {modalBuilding &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
            onClick={() => setModalBuilding(null)}
          >
            <div
              className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setModalBuilding(null)}
                aria-label="Close modal"
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <i className="fi fi-rr-cross-small text-base leading-none" />
              </button>

              <h2 className="text-lg font-bold text-slate-900">
                {existingAssignment ? 'Change Chairman' : 'Assign Chairman'} — {modalBuilding.name}
              </h2>

              {formError && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSaveAssignment} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Select Resident *
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">-- Choose Resident --</option>
                    {users.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.name} — {u.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Scope (Building / Entire Society)
                  </label>
                  <select
                    value={formBuildingId}
                    onChange={(e) => {
                      const nextBId = e.target.value;
                      setFormBuildingId(nextBId);
                      setFormWingId('');
                      void loadWingsForBuilding(nextBId);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="">Entire Society</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={String(b.id)}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {formBuildingId && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Wing Scope
                    </label>
                    <select
                      value={formWingId}
                      onChange={(e) => setFormWingId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                    >
                      <option value="">Entire Building</option>
                      {formWings.map((w) => (
                        <option key={w.id} value={String(w.id)}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Designation
                  </label>
                  <select
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0f766e]"
                  >
                    <option value="Chairman">Chairman</option>
                    <option value="Co-Chairman">Co-Chairman</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setModalBuilding(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={submitting}
                    disabled={submitting || !selectedUserId}
                  >
                    Save Assignment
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
