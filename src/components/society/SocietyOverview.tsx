'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface SocietySummary {
  id: number;
  name: string;
  code: string;
  city: string;
  state: string;
  status: string;
  plan?: { id: number; name: string; code: string } | null;
  _count?: { buildings: number; units: number; residents: number };
}

interface BuildingItem {
  id: number;
  name: string;
  totalFloors: number;
  _count?: { wings: number; units: number };
}

interface UnitItem {
  id: number;
  status: string;
}

interface ResidentItem {
  id: number;
}

interface AssignmentItem {
  id: number;
}

interface NoticeItem {
  id: number;
  title: string;
  priority: string;
  createdAt: string;
}

interface ComplaintItem {
  id: number;
  title: string;
  status: string;
  priority: string;
  createdAt: string;
}

export function SocietyOverview() {
  const { activeSocietyId, setActiveSocietyId, isSuperAdmin } =
    useActiveSociety();
  const [society, setSociety] = useState<SocietySummary | null>(null);
  const [buildings, setBuildings] = useState<BuildingItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [residents, setResidents] = useState<ResidentItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [societies, setSocieties] = useState<SocietySummary[]>([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState<number | null>(
    null,
  );
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const user = getStoredUser();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    const savedId =
      !user?.societyId && typeof window !== 'undefined'
        ? Number(localStorage.getItem('sm_admin_society_id') || 0) || null
        : null;
    const activeSocId = activeSocietyId ?? selectedSocietyId ?? user?.societyId ?? savedId;
    const socQuery = activeSocId ? `?societyId=${activeSocId}` : '';

    Promise.all([
      apiRequest<SocietySummary[]>('/societies', { headers }).catch(() => []),
      apiRequest<BuildingItem[]>(`/buildings${socQuery}`, { headers }).catch(
        () => [],
      ),
      apiRequest<UnitItem[]>(`/units${socQuery}`, { headers }).catch(() => []),
      apiRequest<ResidentItem[]>(`/residents${socQuery}`, { headers }).catch(
        () => [],
      ),
      apiRequest<AssignmentItem[]>(`/building-assignments${socQuery}`, {
        headers,
      }).catch(() => []),
      apiRequest<NoticeItem[]>(`/notices${socQuery}`, { headers }).catch(
        () => [],
      ),
      apiRequest<ComplaintItem[]>(`/complaints${socQuery}`, { headers }).catch(
        () => [],
      ),
    ])
      .then(
        ([socList, bldgs, unitList, resList, assignList, noticeList, compList]) => {
          if (!active) return;
          setSocieties(socList);
          const targetSoc =
            (activeSocId
              ? socList.find((s) => s.id === activeSocId)
              : undefined) ??
            socList[0] ??
            null;
          setSociety(targetSoc);
          if (targetSoc && !selectedSocietyId) {
            setSelectedSocietyId(targetSoc.id);
          }
          setBuildings(bldgs);
          setUnits(unitList);
          setResidents(resList);
          setAssignments(assignList);
          setNotices(noticeList.slice(0, 5));
          setComplaints(compList.slice(0, 5));
        },
      )
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load society dashboard.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeSocietyId, selectedSocietyId]);

  const unitCounts = useMemo(() => {
    let occupied = 0;
    let vacant = 0;
    for (const u of units) {
      if (u.status === 'occupied') occupied += 1;
      else if (u.status === 'vacant') vacant += 1;
    }
    return { total: units.length, occupied, vacant };
  }, [units]);

  return (
    <div className="space-y-5">
      {/* Header (PHP parity) */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded bg-green-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-green-800">
              Society Admin
            </span>
            {society && (
              <span className="text-xs font-semibold text-slate-500">
                {society.city}, {society.state}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {loading ? 'Loading...' : (society?.name ?? 'Society Dashboard')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Society overview, block leadership, and residential management.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isSuperAdmin && societies.length > 1 && (
            <select
              aria-label="Switch society"
              value={selectedSocietyId ?? ''}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (!next) return;
                setActiveSocietyId(next);
                setLoading(true);
                setSelectedSocietyId(next);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-[#0f766e] focus:outline-none"
            >
              {societies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          )}
          <Link
            href="/society/buildings"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-home text-xs leading-none"
            />
            <span>Manage Blocks</span>
          </Link>
          <Link
            href="/society/chairmen"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-users text-xs leading-none"
            />
            <span>Manage Chairmen</span>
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

      {/* Current Plan Card (PHP parity) */}
      {society?.plan && (
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#0d9488] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-credit-card text-lg leading-none"
                />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Current Plan
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold text-slate-900">
                    {society.plan.name}
                  </span>
                  <span className="rounded-full border border-transparent bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                    Active
                  </span>
                </div>
              </div>
            </div>
            <Link
              href="/admin/plans"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span>Subscription Details &rarr;</span>
            </Link>
          </div>
        </div>
      )}

      {/* 4 Live KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Blocks
            </p>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {loading ? '—' : buildings.length}
            </p>
            <Link
              href="/society/buildings"
              className="mt-1.5 inline-block text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Manage Blocks &rarr;
            </Link>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-building text-lg leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Flats
            </p>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {loading ? '—' : unitCounts.total}
            </p>
            <p className="mt-1.5 text-xs font-medium text-emerald-600">
              {loading
                ? '—'
                : `${unitCounts.occupied} Occupied • ${unitCounts.vacant} Vacant`}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-home text-lg leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Members
            </p>
            <p className="mt-1.5 text-3xl font-extrabold text-[#0f766e]">
              {loading ? '—' : residents.length}
            </p>
            <Link
              href="/society/residents"
              className="mt-1.5 inline-block text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Members Directory &rarr;
            </Link>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-users text-lg leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Block Chairmen
            </p>
            <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
              {loading ? '—' : assignments.length}
            </p>
            <Link
              href="/society/chairmen"
              className="mt-1.5 inline-block text-xs font-semibold text-[#0f766e] hover:underline"
            >
              Manage Chairmen &rarr;
            </Link>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-user-add text-lg leading-none"
            />
          </div>
        </div>
      </div>

      {/* Blocks Overview */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-slate-900">
            Blocks &amp; Buildings Overview
          </h2>
          <Link
            href="/society/buildings"
            className="text-xs font-semibold text-[#0f766e] hover:underline"
          >
            View All &rarr;
          </Link>
        </div>
        <div className="p-5">
          {loading ? (
            <p className="text-sm text-slate-500">Loading blocks...</p>
          ) : buildings.length === 0 ? (
            <p className="text-sm text-slate-500">
              No blocks created yet. Add your first block to get started.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {buildings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="font-bold text-slate-900">{b.name}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {b.totalFloors} Floors
                    {b._count
                      ? ` • ${b._count.wings} Wings • ${b._count.units} Units`
                      : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Notices & Complaints */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">Recent Notices</h2>
            <Link
              href="/society/notices"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 p-2">
            {notices.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                No notices published yet.
              </p>
            ) : (
              notices.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <span className="truncate font-medium text-slate-900">
                    {n.title}
                  </span>
                  <span className="shrink-0 rounded-full border border-transparent bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                    {n.priority}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">
              Recent Complaints
            </h2>
            <Link
              href="/society/complaints"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100 p-2">
            {complaints.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                No complaints reported yet.
              </p>
            ) : (
              complaints.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                >
                  <span className="truncate font-medium text-slate-900">
                    {c.title}
                  </span>
                  <span className="shrink-0 rounded-full border border-transparent bg-amber-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-amber-800">
                    {c.status.replace('_', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
