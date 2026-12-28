'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface UnitRow {
  id: number;
  unitNumber: string;
  floor: number;
  type: string;
  status: string;
  building?: { id: number; name: string } | null;
  wing?: { id: number; name: string } | null;
}

export function FloorsView() {
  const { activeSocietyId, isSuperAdmin } = useActiveSociety();
  const user = getStoredUser();
  const resolvedId = !isSuperAdmin && user?.societyId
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

  const { data: units = [], isLoading, error } = useQuery<UnitRow[]>({
    queryKey: ['society-floors-units', resolvedId],
    queryFn: async () => {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const qs = resolvedId ? `?societyId=${resolvedId}` : '';
      const buildings = await apiRequest<{ id: number; name: string }[]>(
        `/buildings${qs}`,
        { headers },
      );
      if (!buildings.length) return [];
      const lists = await Promise.all(
        buildings.map((b) =>
          apiRequest<UnitRow[]>(`/units?buildingId=${b.id}`, { headers }).then(
            (rows) =>
              rows.map((u) => ({
                ...u,
                building: u.building ?? { id: b.id, name: b.name },
              })),
          ),
        ),
      );
      return lists.flat();
    },
  });

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; building: string; wing: string; floor: number; units: UnitRow[] }
    >();
    for (const u of units) {
      const building = u.building?.name ?? 'Building';
      const wing = u.wing?.name ?? 'Main';
      const floor = Number(u.floor ?? 1);
      const key = `${building}-${wing}-${floor}`;
      const existing = map.get(key);
      if (existing) {
        existing.units.push(u);
      } else {
        map.set(key, { key, building, wing, floor, units: [u] });
      }
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        a.building.localeCompare(b.building) ||
        a.wing.localeCompare(b.wing) ||
        a.floor - b.floor,
    );
  }, [units]);

  if (isLoading) return <SkeletonPage />;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load floors overview.'}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Floors Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Flats grouped by building, wing, and floor level.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Floor Groups
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {groups.length}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Total Flats
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0f766e]">
            {units.length}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Occupied Flats
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-green-500">
            {units.filter((u) => u.status === 'occupied').length}
          </div>
        </SpotlightCard>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No flats configured yet.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <SpotlightCard key={g.key} className="p-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {g.building} &bull; Wing {g.wing}
                  </div>
                  <div className="text-xs text-slate-500">
                    Floor {g.floor === 0 ? 'Ground' : g.floor}
                  </div>
                </div>
                <span className="rounded-full bg-[#0f766e]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0f766e]">
                  {g.units.length} {g.units.length === 1 ? 'flat' : 'flats'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {g.units.map((u) => (
                  <span
                    key={u.id}
                    className={`rounded-md border px-2 py-1 font-mono text-xs font-semibold ${
                      u.status === 'occupied'
                        ? 'border-green-200 bg-green-100 text-green-800'
                        : 'border-slate-200 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {u.unitNumber}
                  </span>
                ))}
              </div>
            </SpotlightCard>
          ))}
        </div>
      )}
    </div>
  );
}
