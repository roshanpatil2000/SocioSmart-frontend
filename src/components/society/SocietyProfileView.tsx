'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { Button } from '@/components/ui/button';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface SocietyProfile {
  id: number;
  name: string;
  legalName: string | null;
  code: string;
  registrationNo: string | null;
  tagline: string | null;
  securityPhone: string | null;
  address: string | null;
  city: string;
  state: string;
  pincode: string | null;
  email: string | null;
  contactNumber: string | null;
  currencySymbol?: string | null;
  status: string;
  createdAt?: string;
  _count?: {
    buildings?: number;
    units?: number;
    residents?: number;
  };
}

function formatDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none';

export function SocietyProfileView() {
  const queryClient = useQueryClient();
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

  const { data: societies = [], isLoading, error } = useQuery<SocietyProfile[]>({
    queryKey: ['society-profile', resolvedId],
    queryFn: () => {
      const token = getToken();
      return apiRequest<SocietyProfile[]>('/societies', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    },
  });

  const society =
    (resolvedId
      ? societies.find((s) => s.id === resolvedId)
      : undefined) ??
    societies.find((s) => s.id === user?.societyId) ??
    societies[0] ??
    null;

  const [name, setName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [registrationNo, setRegistrationNo] = useState('');
  const [tagline, setTagline] = useState('');
  const [securityPhone, setSecurityPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincode, setPincode] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!society) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(society.name ?? '');
    setLegalName(society.legalName ?? '');
    setRegistrationNo(society.registrationNo ?? '');
    setTagline(society.tagline ?? '');
    setSecurityPhone(society.securityPhone ?? '');
    setAddress(society.address ?? '');
    setCity(society.city ?? '');
    setStateVal(society.state ?? '');
    setPincode(society.pincode ?? '');
    setContactNumber(society.contactNumber ?? '');
    setEmail(society.email ?? '');
  }, [society]);

  const isDirty = Boolean(
    society &&
      (name !== (society.name ?? '') ||
        legalName !== (society.legalName ?? '') ||
        registrationNo !== (society.registrationNo ?? '') ||
        tagline !== (society.tagline ?? '') ||
        securityPhone !== (society.securityPhone ?? '') ||
        address !== (society.address ?? '') ||
        city !== (society.city ?? '') ||
        stateVal !== (society.state ?? '') ||
        pincode !== (society.pincode ?? '') ||
        contactNumber !== (society.contactNumber ?? '') ||
        email !== (society.email ?? '')),
  );

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!society || !isDirty) return;
    setSaving(true);
    setFlash(null);
    setSaveError(null);
    try {
      const token = getToken();
      await apiRequest(`/societies/${society.id}`, {
        method: 'PATCH',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          name: name.trim(),
          legalName: legalName.trim() || null,
          registrationNo: registrationNo.trim() || null,
          tagline: tagline.trim() || null,
          securityPhone: securityPhone.trim() || null,
          address: address.trim() || null,
          city: city.trim(),
          state: stateVal.trim(),
          pincode: pincode.trim() || null,
          contactNumber: contactNumber.trim(),
          email: email.trim(),
        }),
      });
      setFlash('Society profile updated successfully.');
      await queryClient.invalidateQueries({ queryKey: ['society-profile'] });
    } catch (err) {
      setSaveError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update society profile.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (isLoading) return <SkeletonPage />;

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

  const symbol = society.currencySymbol ?? '₹';

  return (
    <div className="space-y-5">
      {/* Header (PHP parity) */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f766e]">
            {society.code}
          </span>
          <span className="text-xs font-semibold text-slate-500">
            {society.city}, {society.state}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {society.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Official society registration credentials, administrative settings and
          contact coordinates.
        </p>
      </div>

      {/* 3 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SpotlightCard className="p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Registered Blocks
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {society._count?.buildings ?? 0}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total Flats
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {society._count?.units ?? 0}
          </div>
        </SpotlightCard>
        <SpotlightCard className="p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Active Residents
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {society._count?.residents ?? 0}
          </div>
        </SpotlightCard>
      </div>

      {flash && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {flash}
        </div>
      )}
      {saveError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {saveError}
        </div>
      )}

      {/* 2-Column Main Grid (equal width) */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Left: Editable Society Profile Details */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">
              Society Profile Details
            </h2>
            <span className="rounded-md bg-green-100 px-2.5 py-0.5 text-xs font-bold capitalize text-green-800">
              {society.status}
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Society Display Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Legal Name (For Invoices &amp; Formal Notices)
              </label>
              <input
                type="text"
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="e.g. Shree Radhe Residency Co-operative Housing Society Ltd."
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Registration / Reference No
                </label>
                <input
                  type="text"
                  value={registrationNo}
                  onChange={(e) => setRegistrationNo(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Tagline / Motto
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Exclusive Smart Living with Serenity & Security"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Registered Physical Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  State
                </label>
                <input
                  type="text"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Pincode
                </label>
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Official Contact Phone *
                </label>
                <input
                  type="tel"
                  required
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Official Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Main Gate Security Intercom / Mobile
              </label>
              <input
                type="tel"
                value={securityPhone}
                onChange={(e) => setSecurityPhone(e.target.value)}
                placeholder="e.g. +91 98200 11111"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={!isDirty}
                loading={saving}
                leftIcon={
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-check text-xs leading-none"
                  />
                }
              >
                Save Profile Changes
              </Button>
            </div>
          </form>
        </div>

        {/* Right: Identifiers + Quick Navigation */}
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Society Identifiers
              </h2>
            </div>
            <dl className="divide-y divide-slate-100 px-5 py-2 text-sm">
              <IdentifierRow
                label="Unique Code:"
                value={society.code}
                highlight
              />
              <IdentifierRow
                label="Onboarded Date:"
                value={formatDate(society.createdAt)}
              />
              <IdentifierRow
                label="Default Currency:"
                value={`${symbol} (INR)`}
              />
              <IdentifierRow
                label="Security Desk:"
                value={society.securityPhone ?? '—'}
              />
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Quick Navigation
              </h2>
            </div>
            <div className="space-y-2 p-4">
              <Link
                href="/society/buildings"
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-building text-xs leading-none text-slate-500"
                />
                <span>Manage Buildings &amp; Wings</span>
              </Link>
              <Link
                href="/society/units"
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-grid text-xs leading-none text-slate-500"
                />
                <span>Manage Flats &amp; Units</span>
              </Link>
              {/* TODO: Update "Society Notices & Bylaws" redirection to the dedicated documents & bylaws page once built. */}
              <Link
                href="/society/notices"
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-document text-xs leading-none text-slate-500"
                />
                <span>Society Notices &amp; Bylaws</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function IdentifierRow({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-3">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd
        className={`text-sm font-semibold ${
          highlight ? 'font-mono text-[#0d9488]' : 'text-slate-900'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
