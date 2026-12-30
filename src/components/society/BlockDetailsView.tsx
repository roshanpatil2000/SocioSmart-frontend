'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { SkeletonPage } from '@/components/common/Loaders';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

interface BuildingDetail {
  id: number;
  societyId: number;
  name: string;
  totalFloors: number;
  description: string | null;
  society?: {
    id: number;
    name: string;
    code: string;
  };
  _count?: {
    wings: number;
    units: number;
  };
}

interface UnitSummary {
  id: number;
  buildingId: number;
  unitNumber: string;
  floor: number;
  status?: string;
}

interface ChairmanAssignment {
  id: number;
  buildingId: number | null;
  wingId: number | null;
  status?: string;
  designation?: string | null;
  user?: {
    id: number;
    name: string;
  } | null;
}

interface ResidentSummary {
  id: number;
  userId: number;
  user?: {
    id: number;
    name: string;
    phone?: string | null;
    email?: string | null;
  } | null;
  unit?: {
    id: number;
    unitNumber: string;
    floor: number;
    building?: {
      id: number;
      name: string;
    } | null;
  } | null;
}

interface BillSummary {
  id: number;
  unitId?: number;
  amount?: number | string;
  totalAmount?: number | string;
  paidAmount?: number | string;
  status?: string;
  category?: string;
  title?: string;
}

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function BlockDetailsView({ buildingId }: { buildingId: number }) {
  const [building, setBuilding] = useState<BuildingDetail | null>(null);
  const [societyName, setSocietyName] = useState<string>('');
  const [units, setUnits] = useState<UnitSummary[]>([]);
  const [residents, setResidents] = useState<ResidentSummary[]>([]);
  const [assignments, setAssignments] = useState<ChairmanAssignment[]>([]);
  const [bills, setBills] = useState<BillSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const user = getStoredUser();
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const b = await apiRequest<BuildingDetail>(`/buildings/${buildingId}`, {
          headers,
        });
        if (!active) return;
        setBuilding(b);

        const socId =
          b.societyId ||
          (user?.role === ROLES.SUPER_ADMIN
            ? Number(localStorage.getItem('sm_admin_society_id') || 0)
            : Number(user?.societyId || 0));

        const [socRes, unitsRes, residentsRes, assignRes, billsRes] =
          await Promise.allSettled([
            socId
              ? apiRequest<{ id: number; name: string }>(`/societies/${socId}`, {
                  headers,
                })
              : Promise.resolve(null),
            apiRequest<UnitSummary[]>(`/units?buildingId=${buildingId}`, {
              headers,
            }),
            apiRequest<ResidentSummary[]>(
              `/residents${socId ? `?societyId=${socId}` : ''}`,
              { headers },
            ),
            apiRequest<ChairmanAssignment[]>(
              `/building-assignments${socId ? `?societyId=${socId}` : ''}`,
              { headers },
            ),
            apiRequest<BillSummary[]>(
              `/bills${socId ? `?societyId=${socId}` : ''}`,
              { headers },
            ),
          ]);

        if (!active) return;

        if (socRes.status === 'fulfilled' && socRes.value) {
          setSocietyName(socRes.value.name);
        } else if (b.society?.name) {
          setSocietyName(b.society.name);
        }

        if (unitsRes.status === 'fulfilled') {
          setUnits(unitsRes.value);
        }

        if (residentsRes.status === 'fulfilled') {
          setResidents(
            residentsRes.value.filter(
              (r) => r.unit?.building?.id === buildingId,
            ),
          );
        }

        if (assignRes.status === 'fulfilled') {
          setAssignments(assignRes.value);
        }

        if (billsRes.status === 'fulfilled' && Array.isArray(billsRes.value)) {
          setBills(billsRes.value);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load block details.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [buildingId]);

  const unitIdSet = useMemo(() => new Set(units.map((u) => u.id)), [units]);

  const occupiedCount = useMemo(
    () =>
      units.filter((u) => (u.status ?? '').toLowerCase() === 'occupied').length,
    [units],
  );
  const vacantCount = Math.max(0, units.length - occupiedCount);

  const chairmanInfo = useMemo(() => {
    const activeAssigns = assignments.filter(
      (a) => a.user?.name && (!a.status || a.status.toLowerCase() === 'active'),
    );
    const blockLevel = activeAssigns.find(
      (a) => a.buildingId === buildingId && (a.wingId === null || a.wingId === undefined),
    );
    const wingLevel = activeAssigns.find((a) => a.buildingId === buildingId);
    const societyLevel = activeAssigns.find(
      (a) => a.buildingId === null || a.buildingId === undefined,
    );
    return blockLevel ?? wingLevel ?? societyLevel ?? null;
  }, [assignments, buildingId]);

  const chairmanUserIds = useMemo(() => {
    const set = new Set<number>();
    for (const a of assignments) {
      if (
        a.user?.id &&
        (!a.status || a.status.toLowerCase() === 'active') &&
        (a.buildingId === buildingId || a.buildingId === null)
      ) {
        set.add(a.user.id);
      }
    }
    return set;
  }, [assignments, buildingId]);

  const blockBills = useMemo(
    () => bills.filter((b) => b.unitId !== undefined && unitIdSet.has(b.unitId)),
    [bills, unitIdSet],
  );

  const ledger = useMemo(() => {
    const buckets = {
      maintenance: { paid: 0, pending: 0 },
      water: { paid: 0, pending: 0 },
      other: { paid: 0, pending: 0 },
    };

    for (const b of blockBills) {
      const total = Number(b.totalAmount ?? b.amount ?? 0);
      const paid = Number(b.paidAmount ?? (b.status === 'paid' ? total : 0));
      const pending = Math.max(0, total - paid);
      const cat = `${b.category ?? ''} ${b.title ?? ''}`.toLowerCase();

      const target = cat.includes('water')
        ? buckets.water
        : cat.includes('maintenance') || !cat.trim()
          ? buckets.maintenance
          : buckets.other;

      target.paid += paid;
      target.pending += pending;
    }

    return buckets;
  }, [blockBills]);

  const pendingByUnit = useMemo(() => {
    const map = new Map<number, number>();
    for (const b of blockBills) {
      if (b.unitId === undefined) continue;
      const total = Number(b.totalAmount ?? b.amount ?? 0);
      const paid = Number(b.paidAmount ?? (b.status === 'paid' ? total : 0));
      const pending = Math.max(0, total - paid);
      if (pending > 0) {
        map.set(b.unitId, (map.get(b.unitId) ?? 0) + pending);
      }
    }
    return map;
  }, [blockBills]);

  if (loading) {
    return <SkeletonPage />;
  }

  if (error || !building) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error ?? 'Block not found.'}
        </div>
        <Link href="/society/buildings">
          <Button variant="secondary">&lt; Back to Blocks</Button>
        </Link>
      </div>
    );
  }

  const blockCode = `BLK-${building.name.replace(/building|block/gi, '').trim().toUpperCase() || building.id}`;
  const wingCount = building._count?.wings ?? 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/society/buildings"
              className="font-semibold text-[#14b8a6] hover:underline"
            >
              ← All Blocks
            </Link>
            <span className="text-slate-400">•</span>
            <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#14b8a6]">
              {blockCode}
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              Active
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {building.name}
          </h1>
          <p className="text-sm text-slate-500">
            Society:{' '}
            <span className="font-semibold text-slate-700">
              {societyName || '—'}
            </span>{' '}
            • Block Summary, Leadership, Finances &amp; Member Roster
          </p>
        </div>
      </div>

      {/* Block Summary */}
      <SpotlightCard className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="fi fi-rr-building text-sm leading-none text-[#14b8a6]"
            />
            <h2 className="text-sm font-bold text-slate-900">
              Block Summary — {building.name}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Chairman:{' '}
            {chairmanInfo?.user?.name ? (
              <span className="font-semibold text-sky-600">
                {chairmanInfo.user.name}
                {chairmanInfo.designation
                  ? ` (${chairmanInfo.designation})`
                  : ' (Chairman)'}
              </span>
            ) : (
              <span className="font-medium text-slate-400">Unassigned</span>
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <SummaryTile value={building.name} label="Block Name" />
          <SummaryTile
            value={chairmanInfo?.user?.name ?? '—'}
            label="Chairman"
            valueClass="text-sky-600"
          />
          <SummaryTile
            value={String(residents.length)}
            label="Total Members"
            valueClass="text-indigo-600"
          />
          <SummaryTile value={String(units.length)} label="Total Flats" />
          <SummaryTile
            value={String(wingCount)}
            label="Total Wings"
            valueClass="text-[#0f766e]"
          />
          <SummaryTile
            value={String(building.totalFloors)}
            label="Total Floors"
          />
          <SummaryTile
            value={String(occupiedCount)}
            label="Occupied Units"
            valueClass="text-emerald-600"
          />
          <SummaryTile
            value={String(vacantCount)}
            label="Vacant Units"
            valueClass="text-amber-600"
          />
        </div>
      </SpotlightCard>

      {/* Bill & Collection Information */}
      <SpotlightCard className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="fi fi-rr-dollar text-sm leading-none text-[#14b8a6]"
            />
            <h2 className="text-sm font-bold text-slate-900">
              Bill &amp; Collection Information — {building.name}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Actual financial ledger for this block only
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <LedgerCard
            icon="fi-rr-home"
            title="Maintenance"
            paid={ledger.maintenance.paid}
            pending={ledger.maintenance.pending}
          />
          <LedgerCard
            icon="fi-rr-raindrops"
            title="Water Bill"
            paid={ledger.water.paid}
            pending={ledger.water.pending}
          />
          <LedgerCard
            icon="fi-rr-credit-card"
            title="Other Bills"
            paid={ledger.other.paid}
            pending={ledger.other.pending}
          />
        </div>
      </SpotlightCard>

      {/* Block Members Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className="fi fi-rr-users-alt text-sm leading-none text-indigo-600"
            />
            <h2 className="text-sm font-bold text-slate-900">
              Block Members ({residents.length} Residents)
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Members registered strictly in {building.name}
          </p>
        </div>

        <div className="max-h-[420px] overflow-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Member Name</th>
                <th className="px-5 py-3">Flat / Unit</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Bill / Payment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {residents.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-8 text-center text-sm text-slate-500"
                  >
                    No members registered in {building.name}.
                  </td>
                </tr>
              ) : (
                residents.map((r) => {
                  const unitId = r.unit?.id;
                  const pending = unitId ? (pendingByUnit.get(unitId) ?? 0) : 0;
                  const isChairman = r.user?.id
                    ? chairmanUserIds.has(r.user.id)
                    : false;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{r.user?.name ?? '—'}</span>
                          {isChairman && (
                            <span className="rounded bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                              Chairman
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900">
                          Flat {r.unit?.unitNumber ?? '—'}
                        </div>
                        <div className="text-xs text-slate-500">
                          Floor {r.unit?.floor ?? '—'}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {r.user?.phone || '—'}
                      </td>
                      <td className="px-5 py-3">
                        {pending > 0 ? (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            Pending {formatInr(pending)}
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            No Dues / Paid
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <p className="text-xs text-slate-500">
          Block Data Isolated • {building.name} • {societyName || '—'}
        </p>
      </div>
    </div>
  );
}

function SummaryTile({
  value,
  label,
  valueClass = 'text-slate-900',
}: {
  value: string;
  label: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-center">
      <p className={`truncate text-sm font-bold ${valueClass}`}>{value}</p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
    </div>
  );
}

function LedgerCard({
  icon,
  title,
  paid,
  pending,
}: {
  icon: string;
  title: string;
  paid: number;
  pending: number;
}) {
  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-2">
        <i
          aria-hidden="true"
          className={`fi ${icon} text-xs leading-none text-[#14b8a6]`}
        />
        <h3 className="text-xs font-bold text-slate-900">{title}</h3>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Collected / Paid:</span>
          <span className="font-bold text-emerald-600">{formatInr(paid)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-500">Pending:</span>
          <span className="font-semibold text-slate-700">
            {formatInr(pending)}
          </span>
        </div>
      </div>
    </div>
  );
}
