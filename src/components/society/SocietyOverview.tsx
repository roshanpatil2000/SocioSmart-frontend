'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface SocietySummary {
  id: number;
  name: string;
  code: string;
  city: string;
  state: string;
  currencySymbol?: string;
  plan?: { name?: string; maxUnits?: number | null } | null;
}

interface BuildingItem {
  id: number;
  name: string;
  totalFloors: number;
  _count?: { wings?: number; units?: number };
}

interface UnitItem {
  id: number;
  buildingId: number;
  status: string;
}

interface ResidentItem {
  id: number;
  unit?: { buildingId?: number } | null;
}

interface AssignmentItem {
  id: number;
  buildingId: number;
  status: string;
  user?: { name?: string } | null;
}

interface NoticeItem {
  id: number;
  title: string;
  content: string;
  priority: string;
  publishedAt: string;
}

interface BillingSummaryResponse {
  kpis?: { totalPending?: number };
  selectedSociety?: { currencySymbol?: string } | null;
}

function formatMoney(value: number, symbol = '₹'): string {
  return `${symbol}${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

const PRIORITY_BADGE: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700',
  high: 'bg-amber-100 text-amber-800',
  normal: 'bg-blue-100 text-blue-800',
  low: 'bg-slate-200 text-slate-700',
};

export function SocietyOverview() {
  const { activeSocietyId, isSuperAdmin } = useActiveSociety();
  const user = typeof window !== 'undefined' ? getStoredUser() : null;

  const resolvedId =
    !isSuperAdmin && user?.societyId
      ? user.societyId
      : activeSocietyId ??
        (typeof window !== 'undefined'
          ? Number(
              new URLSearchParams(window.location.search).get('id') ??
                new URLSearchParams(window.location.search).get('societyId') ??
                localStorage.getItem('sm_admin_society_id') ??
                0,
            ) || null
          : null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['society-dashboard', resolvedId],
    queryFn: async () => {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const qs = resolvedId ? `?societyId=${resolvedId}` : '';

      const [socList, buildings, residents, assignments, notices, billing] =
        await Promise.all([
          apiRequest<SocietySummary[]>('/societies', { headers }).catch(
            () => [],
          ),
          apiRequest<BuildingItem[]>(`/buildings${qs}`, { headers }).catch(
            () => [],
          ),
          apiRequest<ResidentItem[]>(`/residents${qs}`, { headers }).catch(
            () => [],
          ),
          apiRequest<AssignmentItem[]>(`/building-assignments${qs}`, {
            headers,
          }).catch(() => []),
          apiRequest<NoticeItem[]>(`/notices${qs}`, { headers }).catch(
            () => [],
          ),
          apiRequest<BillingSummaryResponse>(`/billing/summary${qs}`, {
            headers,
          }).catch(() => null),
        ]);

      // Fetch units per building because GET /units requires ?buildingId=<id>
      const unitLists = await Promise.all(
        buildings.map((b) =>
          apiRequest<UnitItem[]>(`/units?buildingId=${b.id}`, { headers })
            .then((rows) =>
              rows.map((u) => ({ ...u, buildingId: u.buildingId ?? b.id })),
            )
            .catch(() => []),
        ),
      );
      const units = unitLists.flat();

      const society =
        (resolvedId
          ? socList.find((s) => s.id === resolvedId)
          : undefined) ??
        socList[0] ??
        null;

      return { society, buildings, units, residents, assignments, notices, billing };
    },
  });

  const unitCounts = useMemo(() => {
    const units = data?.units ?? [];
    let occupied = 0;
    let vacant = 0;
    for (const u of units) {
      if (u.status === 'occupied') occupied += 1;
      else if (u.status === 'vacant') vacant += 1;
    }
    return { total: units.length, occupied, vacant };
  }, [data?.units]);

  if (isLoading) {
    return <SkeletonPage />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load society dashboard.'}
      </div>
    );
  }

  const society = data?.society;
  const buildings = data?.buildings ?? [];
  const units = data?.units ?? [];
  const residents = data?.residents ?? [];
  const assignments = data?.assignments ?? [];
  const notices = (data?.notices ?? []).slice(0, 5);
  const symbol =
    data?.billing?.selectedSociety?.currencySymbol ??
    society?.currencySymbol ??
    '₹';
  const pendingDues = Number(data?.billing?.kpis?.totalPending ?? 0);
  const planName = society?.plan?.name ?? 'No Active Plan';
  const maxUnitsLabel = society?.plan?.maxUnits
    ? `Up to ${society.plan.maxUnits} Units`
    : society?.plan
      ? 'Unlimited Units'
      : 'Contact Admin';

  return (
    <div className="space-y-5">
      {/* Header (exact PHP parity) */}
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
            {society?.name ?? 'Society Dashboard'}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Society overview, block leadership, and residential management.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link href="/society/buildings">
            <Button
              variant="outline"
              leftIcon={
                <i
                  aria-hidden="true"
                  className="fi fi-rr-home text-xs leading-none"
                />
              }
            >
              Manage Blocks
            </Button>
          </Link>
          <Link href="/society/chairmen">
            <Button
              leftIcon={
                <i
                  aria-hidden="true"
                  className="fi fi-rr-user-add text-xs leading-none"
                />
              }
            >
              Manage Chairmen
            </Button>
          </Link>
        </div>
      </div>

      {/* CURRENT PLAN Banner Card (exact PHP parity) */}
      <SpotlightCard className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
            <i
              aria-hidden="true"
              className="fi fi-rr-credit-card text-lg leading-none"
            />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Current Plan
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold text-slate-900">
                {planName}
              </span>
              {society?.plan && (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800">
                  Active
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Flat / Unit Limit:{' '}
              <strong className="text-slate-800">{maxUnitsLabel}</strong>
            </div>
          </div>
        </div>
        <Link href="/society/subscription">
          <Button
            variant="outline"
            size="sm"
            rightIcon={
              <i
                aria-hidden="true"
                className="fi fi-rr-arrow-right text-[10px] leading-none"
              />
            }
          >
            My Subscription Plan
          </Button>
        </Link>
      </SpotlightCard>

      {/* 5 KPI Cards Row (exact PHP parity) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SpotlightCard className="flex flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Total Blocks
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {buildings.length}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
              <i aria-hidden="true" className="fi fi-rr-building text-sm leading-none" />
            </div>
          </div>
          <Link
            href="/society/buildings"
            className="mt-3 text-[11px] font-semibold text-[#0f766e] hover:underline"
          >
            Manage Blocks &rarr;
          </Link>
        </SpotlightCard>

        <SpotlightCard className="flex flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Total Flats
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900">
                {unitCounts.total}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <i aria-hidden="true" className="fi fi-rr-home text-sm leading-none" />
            </div>
          </div>
          <div className="mt-3 text-[11px] font-medium text-emerald-600">
            {unitCounts.occupied} Occupied &bull; {unitCounts.vacant} Vacant
          </div>
        </SpotlightCard>

        <SpotlightCard className="flex flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Total Members
              </div>
              <div className="mt-1 text-2xl font-extrabold text-sky-500">
                {residents.length}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
              <i aria-hidden="true" className="fi fi-rr-users text-sm leading-none" />
            </div>
          </div>
          <Link
            href="/society/residents"
            className="mt-3 text-[11px] font-semibold text-[#0f766e] hover:underline"
          >
            Members Directory &rarr;
          </Link>
        </SpotlightCard>

        <SpotlightCard className="flex flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Block Chairmen
              </div>
              <div className="mt-1 text-2xl font-extrabold text-amber-500">
                {assignments.length}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <i aria-hidden="true" className="fi fi-rr-user-add text-sm leading-none" />
            </div>
          </div>
          <Link
            href="/society/chairmen"
            className="mt-3 text-[11px] font-semibold text-[#0f766e] hover:underline"
          >
            Manage Chairmen &rarr;
          </Link>
        </SpotlightCard>

        <SpotlightCard className="flex flex-col justify-between p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Pending Dues
              </div>
              <div
                className={`mt-1 text-xl font-extrabold ${
                  pendingDues > 0 ? 'text-red-500' : 'text-green-500'
                }`}
              >
                {formatMoney(pendingDues, symbol)}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
              <i aria-hidden="true" className="fi fi-rr-dollar text-sm leading-none" />
            </div>
          </div>
          <Link
            href="/society/dues"
            className="mt-3 text-[11px] font-semibold text-[#0f766e] hover:underline"
          >
            Dues Tracker &rarr;
          </Link>
        </SpotlightCard>
      </div>

      {/* Blocks & Leadership Overview Table (exact PHP parity) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i aria-hidden="true" className="fi fi-rr-home text-sm leading-none text-[#0f766e]" />
            <span>Blocks &amp; Leadership Overview</span>
          </div>
          <Link href="/society/chairmen">
            <Button
              variant="outline"
              size="sm"
              rightIcon={
                <i
                  aria-hidden="true"
                  className="fi fi-rr-arrow-right text-[10px] leading-none"
                />
              }
            >
              Chairmen Roster
            </Button>
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Block</th>
                <th className="px-5 py-3">Wings &amp; Floors</th>
                <th className="px-5 py-3">Flats (Occupied / Vacant)</th>
                <th className="px-5 py-3">Members</th>
                <th className="px-5 py-3">Assigned Chairman</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {buildings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No blocks configured for this society yet.
                  </td>
                </tr>
              ) : (
                buildings.map((b) => {
                  const bUnits = units.filter((u) => u.buildingId === b.id);
                  const bOcc = bUnits.filter((u) => u.status === 'occupied').length;
                  const bVac = bUnits.filter((u) => u.status === 'vacant').length;
                  const bMembers = residents.filter(
                    (r) => r.unit?.buildingId === b.id,
                  ).length;
                  const chairman = assignments.find(
                    (a) => a.buildingId === b.id && a.status === 'active',
                  );

                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-bold text-slate-900">
                        {b.name}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {b._count?.wings ?? 0} Wings &bull; {b.totalFloors} Floors
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900">
                          {bUnits.length} Total
                        </div>
                        <div className="text-xs text-green-600">
                          {bOcc} Occupied &bull; {bVac} Vacant
                        </div>
                      </td>
                      <td className="px-5 py-3 font-semibold text-sky-500">
                        {bMembers} Members
                      </td>
                      <td className="px-5 py-3">
                        {chairman ? (
                          <div>
                            <div className="font-semibold text-sky-500">
                              {chairman.user?.name ?? 'Assigned'}
                            </div>
                            <span className="mt-0.5 inline-block rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                              Active
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Unassigned
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link href="/society/buildings">
                          <Button variant="outline" size="sm">
                            Manage
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Important Notices Card (exact PHP parity) */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i aria-hidden="true" className="fi fi-rr-megaphone text-sm leading-none text-[#0f766e]" />
            <span>Important Notices</span>
          </div>
          <Link href="/society/notices">
            <Button variant="outline" size="sm">
              View All
            </Button>
          </Link>
        </div>

        <div className="divide-y divide-slate-100">
          {notices.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No notices published yet.
            </div>
          ) : (
            notices.map((n) => (
              <div
                key={n.id}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                        PRIORITY_BADGE[n.priority] ??
                        'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {n.priority}
                    </span>
                    <span className="text-xs text-slate-400">
                      {formatDate(n.publishedAt)}
                    </span>
                  </div>
                  <div className="mt-1 font-bold text-slate-900">{n.title}</div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {n.content}
                  </p>
                </div>
                <Link href="/society/notices" className="shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    rightIcon={
                      <i
                        aria-hidden="true"
                        className="fi fi-rr-arrow-right text-[10px] leading-none"
                      />
                    }
                  >
                    Read
                  </Button>
                </Link>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
