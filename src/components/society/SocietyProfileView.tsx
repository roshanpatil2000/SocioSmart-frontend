'use client';

import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface SocietyProfile {
  id: number;
  name: string;
  code: string;
  registrationNo: string | null;
  address: string | null;
  city: string;
  state: string;
  pincode: string | null;
  email: string | null;
  contactNumber: string | null;
  status: string;
  _count?: {
    buildings?: number;
    units?: number;
    residents?: number;
  };
}

export function SocietyProfileView() {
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

  const { data: societies = [], isLoading, error } = useQuery<SocietyProfile[]>({
    queryKey: ['society-profile', resolvedId],
    queryFn: () => {
      const token = getToken();
      return apiRequest<SocietyProfile[]>('/societies', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    },
  });

  if (isLoading) return <SkeletonPage />;

  const society =
    (resolvedId
      ? societies.find((s) => s.id === resolvedId)
      : undefined) ??
    societies.find((s) => s.id === user?.societyId) ??
    societies[0] ??
    null;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load society profile.'}
      </div>
    );
  }

  if (!society) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        No society profile found.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f766e]">
            {society.code}
          </span>
          <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-green-800">
            {society.status}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {society.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Registered society profile, contact information, and structural overview.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Buildings / Blocks
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {society._count?.buildings ?? 0}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Total Flats / Units
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#0f766e]">
            {society._count?.units ?? 0}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Active Residents
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-green-500">
            {society._count?.residents ?? 0}
          </div>
        </SpotlightCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SpotlightCard className="p-5">
          <h2 className="text-sm font-bold text-slate-900">
            Registration &amp; Location
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <DetailRow label="Society Code" value={society.code} />
            <DetailRow
              label="Registration No."
              value={society.registrationNo ?? '—'}
            />
            <DetailRow label="Address" value={society.address ?? '—'} />
            <DetailRow
              label="City / State"
              value={`${society.city}, ${society.state}`}
            />
            <DetailRow label="Pincode" value={society.pincode ?? '—'} />
          </dl>
        </SpotlightCard>

        <SpotlightCard className="p-5">
          <h2 className="text-sm font-bold text-slate-900">
            Contact Details
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <DetailRow label="Office Email" value={society.email ?? '—'} />
            <DetailRow
              label="Contact Phone"
              value={society.contactNumber ?? '—'}
            />
            <DetailRow label="Status" value={society.status} />
          </dl>
        </SpotlightCard>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="font-medium text-slate-900">{value}</dd>
    </div>
  );
}
