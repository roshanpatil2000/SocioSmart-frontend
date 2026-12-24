'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  clearSession,
  getStoredUser,
  getToken,
  type UserProfile,
} from '@/lib/auth';
import { getDashboardRoute, ROLES } from '@/lib/constants';

interface NavItem {
  label: string;
  href: string;
  icon: string;
}

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  [ROLES.SUPER_ADMIN]: [
    { label: 'Dashboard', href: '/admin', icon: 'fi-rr-apps' },
    { label: 'Societies', href: '/admin/societies', icon: 'fi-rr-building' },
    { label: 'Users', href: '/admin/users', icon: 'fi-rr-users' },
    {
      label: 'Demo Requests',
      href: '/admin/demo-requests',
      icon: 'fi-rr-envelope',
    },
    { label: 'Audit Logs', href: '/admin/logs', icon: 'fi-rr-document' },
  ],
  [ROLES.SOCIETY_ADMIN]: [
    { label: 'Dashboard', href: '/society', icon: 'fi-rr-apps' },
    { label: 'Buildings', href: '/society/buildings', icon: 'fi-rr-building' },
    { label: 'Residents', href: '/society/residents', icon: 'fi-rr-users' },
    { label: 'Billing', href: '/society/billing', icon: 'fi-rr-receipt' },
    { label: 'Notices', href: '/society/notices', icon: 'fi-rr-megaphone' },
  ],
  [ROLES.COMMITTEE_MEMBER]: [
    { label: 'Dashboard', href: '/society', icon: 'fi-rr-apps' },
    { label: 'Residents', href: '/society/residents', icon: 'fi-rr-users' },
    { label: 'Notices', href: '/society/notices', icon: 'fi-rr-megaphone' },
  ],
  [ROLES.BLOCK_CHAIRMAN]: [
    { label: 'Dashboard', href: '/chairman', icon: 'fi-rr-apps' },
    { label: 'My Block', href: '/chairman/block', icon: 'fi-rr-building' },
    { label: 'Dues', href: '/chairman/dues', icon: 'fi-rr-receipt' },
  ],
  [ROLES.RESIDENT]: [
    { label: 'Dashboard', href: '/resident', icon: 'fi-rr-apps' },
    { label: 'My Bills', href: '/resident/bills', icon: 'fi-rr-receipt' },
    { label: 'Complaints', href: '/resident/complaints', icon: 'fi-rr-comment-alt' },
    { label: 'Notices', href: '/resident/notices', icon: 'fi-rr-megaphone' },
  ],
};

interface DashboardShellProps {
  children: ReactNode;
  requiredRoles?: string[];
}

export function DashboardShell({
  children,
  requiredRoles,
}: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const token = getToken();
    const storedUser = getStoredUser();

    if (!token || !storedUser) {
      router.replace('/login');
      return;
    }

    if (
      requiredRoles &&
      requiredRoles.length > 0 &&
      storedUser.role !== ROLES.SUPER_ADMIN &&
      !requiredRoles.includes(storedUser.role)
    ) {
      router.replace(getDashboardRoute(storedUser.role));
      return;
    }

    // Read session from localStorage after mount to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(storedUser);
    setIsReady(true);
  }, [router, requiredRoles]);

  function handleSignOut() {
    clearSession();
    router.replace('/login');
  }

  if (!isReady || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7] text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const navItems = NAV_BY_ROLE[user.role] ?? [];

  return (
    <div className="flex min-h-screen bg-[#f4f5f7] text-slate-900">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link href={getDashboardRoute(user.role)} className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0f766e] text-sm font-bold text-white">
              S
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                SocioSmart
              </span>
              <span className="text-[0.62rem] font-bold uppercase tracking-wider text-slate-500">
                {user.roleTitle}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation"
          >
            <i aria-hidden="true" className="fi fi-rr-cross-small text-lg leading-none" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const isActive =
              item.href === pathname ||
              (item.href !== '/admin' &&
                item.href !== '/society' &&
                item.href !== '/chairman' &&
                item.href !== '/resident' &&
                pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#f0fdfa] text-[#0f766e]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <i aria-hidden="true" className={`fi ${item.icon} text-base leading-none`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            <i aria-hidden="true" className="fi fi-rr-sign-out-alt text-base leading-none" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <i aria-hidden="true" className="fi fi-rr-menu-burger text-base leading-none" />
            </button>
            <span className="text-sm font-semibold text-slate-700">
              {user.societyName ?? 'Platform Console'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold text-slate-900">
                {user.name}
              </div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <i aria-hidden="true" className="fi fi-rr-sign-out-alt text-xs leading-none" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
