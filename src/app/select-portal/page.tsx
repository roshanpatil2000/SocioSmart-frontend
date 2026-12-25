'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  getStoredUser,
  getToken,
  logout,
  PORTAL_META,
  type PortalKey,
  type UserProfile,
} from '@/lib/auth';
import { getDashboardRoute } from '@/lib/constants';

export default function SelectPortalPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    const token = getToken();
    const storedUser = getStoredUser();

    if (!token || !storedUser) {
      router.replace('/login');
      return;
    }

    const portals = storedUser.availablePortals ?? [];
    if (portals.length <= 1) {
      router.replace(getDashboardRoute(storedUser.role));
      return;
    }

    // Read session from localStorage after mount to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(storedUser);
  }, [router]);

  async function handleSignOut() {
    await logout();
    router.replace('/login');
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7] text-sm text-slate-500">
        Loading portals...
      </div>
    );
  }

  const portals: PortalKey[] = user.availablePortals ?? [];

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f5f7] px-4 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-8 text-center">
          <Image
            src="/images/favicon.svg"
            alt="SocioSmart"
            width={48}
            height={48}
            className="mx-auto mb-3 h-12 w-12 rounded-xl"
          />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Choose which workspace you want to open
            {user.societyName ? ` for ${user.societyName}` : ''}.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {portals.map((key) => {
            const meta = PORTAL_META[key];
            return (
              <Link
                key={key}
                href={meta.href}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-[#0f766e] hover:shadow-md"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0f766e]/10 text-[#0f766e] transition group-hover:bg-[#0f766e] group-hover:text-white">
                  <i
                    aria-hidden="true"
                    className={`fi ${meta.icon} text-lg leading-none`}
                  />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">
                  {meta.label}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {meta.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f766e]">
                  Open portal
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-arrow-right text-[11px] leading-none transition group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-red-600"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-sign-out-alt text-sm leading-none"
            />
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
