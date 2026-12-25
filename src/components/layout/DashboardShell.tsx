'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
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

const NAV_SECTION_TITLE: Record<string, string> = {
  [ROLES.SUPER_ADMIN]: 'Platform Administration',
  [ROLES.SOCIETY_ADMIN]: 'Society Management',
  [ROLES.COMMITTEE_MEMBER]: 'Society Management',
  [ROLES.BLOCK_CHAIRMAN]: 'Block Management',
  [ROLES.RESIDENT]: 'My Society',
};

const NAV_BY_ROLE: Record<string, NavItem[]> = {
  [ROLES.SUPER_ADMIN]: [
    { label: 'Dashboard', href: '/admin', icon: 'fi-rr-apps' },
    { label: 'Societies', href: '/admin/societies', icon: 'fi-rr-building' },
    { label: 'Society Billing', href: '/admin/billing', icon: 'fi-rr-credit-card' },
    { label: 'Global Reports', href: '/admin/reports', icon: 'fi-rr-document' },
    { label: 'Subscription Plans', href: '/admin/plans', icon: 'fi-rr-badge' },
    {
      label: 'Demo Inquiries',
      href: '/admin/demo-requests',
      icon: 'fi-rr-phone-call',
    },
    { label: 'Global Users', href: '/admin/users', icon: 'fi-rr-users' },
    { label: 'Audit Logs', href: '/admin/logs', icon: 'fi-rr-time-past' },
    { label: 'My Profile', href: '/admin/profile', icon: 'fi-rr-user' },
    { label: 'System Settings', href: '/admin/settings', icon: 'fi-rr-settings' },
  ],
  [ROLES.SOCIETY_ADMIN]: [
    { label: 'Dashboard', href: '/society', icon: 'fi-rr-apps' },
    { label: 'Society', href: '/society/profile', icon: 'fi-rr-building' },
    { label: 'Blocks', href: '/society/buildings', icon: 'fi-rr-home' },
    { label: 'Wings', href: '/society/wings', icon: 'fi-rr-layout-fluid' },
    { label: 'Floors', href: '/society/floors', icon: 'fi-rr-layers' },
    { label: 'Flats', href: '/society/units', icon: 'fi-rr-grid' },
    { label: 'Members', href: '/society/residents', icon: 'fi-rr-users' },
    { label: 'Chairmen', href: '/society/chairmen', icon: 'fi-rr-user-add' },
    { label: 'Notices', href: '/society/notices', icon: 'fi-rr-megaphone' },
    { label: 'Maintenance & Dues', href: '/society/dues', icon: 'fi-rr-receipt' },
    { label: 'Complaints', href: '/society/complaints', icon: 'fi-rr-exclamation' },
    { label: 'My Profile', href: '/society/my-profile', icon: 'fi-rr-user' },
  ],
  [ROLES.COMMITTEE_MEMBER]: [
    { label: 'Dashboard', href: '/society', icon: 'fi-rr-apps' },
    { label: 'Members', href: '/society/residents', icon: 'fi-rr-users' },
    { label: 'Notices', href: '/society/notices', icon: 'fi-rr-megaphone' },
    { label: 'Complaints', href: '/society/complaints', icon: 'fi-rr-exclamation' },
  ],
  [ROLES.BLOCK_CHAIRMAN]: [
    { label: 'Dashboard', href: '/chairman', icon: 'fi-rr-apps' },
    { label: 'My Block', href: '/chairman/block', icon: 'fi-rr-building' },
    { label: 'Members', href: '/chairman/members', icon: 'fi-rr-users' },
    { label: 'Flats', href: '/chairman/flats', icon: 'fi-rr-grid' },
    { label: 'Pending Dues', href: '/chairman/dues', icon: 'fi-rr-receipt' },
    { label: 'Notices', href: '/chairman/notices', icon: 'fi-rr-megaphone' },
    { label: 'Complaints', href: '/chairman/complaints', icon: 'fi-rr-exclamation' },
  ],
  [ROLES.RESIDENT]: [
    { label: 'My Home', href: '/resident', icon: 'fi-rr-home' },
    { label: 'My Bills', href: '/resident/bills', icon: 'fi-rr-receipt' },
    { label: 'Complaints', href: '/resident/complaints', icon: 'fi-rr-comment-alt' },
    { label: 'Notices', href: '/resident/notices', icon: 'fi-rr-megaphone' },
    { label: 'My Profile', href: '/resident/profile', icon: 'fi-rr-user' },
  ],
};

function getPortalTag(role: string): string {
  if (role === ROLES.SUPER_ADMIN) return 'Master Console';
  if (role === ROLES.BLOCK_CHAIRMAN) return 'Block Portal';
  return 'Society Portal';
}

function getHeaderRoleBadge(role: string, roleTitle: string): string {
  if (role === ROLES.SUPER_ADMIN) return 'SUPER ADMIN';
  if (role === ROLES.SOCIETY_ADMIN) return 'SOCIETY ADMIN';
  if (role === ROLES.BLOCK_CHAIRMAN) return 'BLOCK CHAIRMAN';
  return roleTitle.toUpperCase();
}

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
  const [profileOpen, setProfileOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const profileRef = useRef<HTMLDivElement>(null);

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

    // Read session and saved theme from localStorage after mount to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(storedUser);
    const savedTheme =
      localStorage.getItem('sm_theme') === 'dark' ? 'dark' : 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
    setIsReady(true);
  }, [router, requiredRoles]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleToggleTheme() {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('sm_theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  }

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
  const sectionTitle = NAV_SECTION_TITLE[user.role] ?? 'Navigation';
  const roleBadge = getHeaderRoleBadge(user.role, user.roleTitle);
  const isSuperAdmin = user.role === ROLES.SUPER_ADMIN;
  const isChairman = user.role === ROLES.BLOCK_CHAIRMAN;
  const initial = (user.name?.trim()?.[0] ?? 'U').toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#f4f5f7] text-[#1e293b]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Executive Slate Sidebar (matching PHP design) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[254px] shrink-0 flex-col border-r border-[#1f2937] bg-[#141b25] text-[#94a3b8] transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-[#1f2937] px-5">
          <Link
            href={getDashboardRoute(user.role)}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0f766e] text-base font-bold text-white">
              S
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-[1.05rem] font-extrabold tracking-tight text-white">
                SocioSmart
              </span>
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.6px] text-[#94a3b8]">
                {getPortalTag(user.role)}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-[#94a3b8] hover:bg-[#1e293b] hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-cross-small text-lg leading-none"
            />
          </button>
        </div>

        {/* Role / Society Context Box */}
        <div className="px-3.5 pt-4 pb-2">
          {isSuperAdmin ? (
            <div className="rounded-md border-l-[3px] border-[#a78bfa] bg-[#a78bfa]/15 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#c4b5fd]">
                Platform Owner
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-50">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-layers text-xs leading-none text-[#a78bfa]"
                />
                <span className="truncate">All Housing Societies</span>
              </div>
            </div>
          ) : isChairman ? (
            <div className="rounded-md border-l-[3px] border-[#38bdf8] bg-[#38bdf8]/15 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#7dd3fc]">
                Assigned Block
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-50">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-building text-xs leading-none text-[#38bdf8]"
                />
                <span className="truncate">{user.societyName ?? 'Block'}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-md border-l-[3px] border-[#2dd4bf] bg-[#2dd4bf]/15 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#5eead4]">
                Active Society
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-50">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-building text-xs leading-none text-[#2dd4bf]"
                />
                <span className="truncate">
                  {user.societyName ?? 'Society Portal'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-3">
          <div className="mb-2 px-3 text-[0.68rem] font-bold uppercase tracking-[0.8px] text-slate-500">
            {sectionTitle}
          </div>
          <div className="space-y-0.5">
            {navItems.map((item) => {
              const isRoot =
                item.href === '/admin' ||
                item.href === '/society' ||
                item.href === '/chairman' ||
                item.href === '/resident';
              const isActive = isRoot
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[0.86rem] font-medium transition ${
                    isActive
                      ? 'bg-[#0f766e] text-white'
                      : 'text-[#94a3b8] hover:bg-[#1e293b] hover:text-slate-100'
                  }`}
                >
                  <i
                    aria-hidden="true"
                    className={`fi ${item.icon} w-4 text-center text-[0.95rem] leading-none`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom Logout */}
        <div className="border-t border-[#1f2937] p-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-[0.86rem] font-medium text-[#94a3b8] transition hover:bg-[#1e293b] hover:text-red-400"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-sign-out-alt w-4 text-center text-[0.95rem] leading-none"
            />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation"
            >
              <i
                aria-hidden="true"
                className="fi fi-rr-menu-burger text-base leading-none"
              />
            </button>

            {/* Society / Console Badge Pill */}
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
              <i
                aria-hidden="true"
                className={`fi ${
                  isSuperAdmin ? 'fi-rr-layers text-[#6d28d9]' : 'fi-rr-building text-[#0f766e]'
                } text-base leading-none`}
              />
              <div className="leading-tight">
                <div className="text-[0.84rem] font-bold text-slate-900">
                  {isSuperAdmin
                    ? 'SocioSmart Master Console'
                    : (user.societyName ?? 'SocietyManagement')}
                </div>
                <div
                  className={`text-[0.65rem] font-extrabold tracking-[0.5px] ${
                    isSuperAdmin
                      ? 'text-[#6d28d9]'
                      : isChairman
                        ? 'text-[#0284c7]'
                        : 'text-[#0f766e]'
                  }`}
                >
                  {roleBadge}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Mode Toggler */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label="Toggle theme"
              title={
                theme === 'light'
                  ? 'Switch to dark mode'
                  : 'Switch to light mode'
              }
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <i
                aria-hidden="true"
                className={`fi ${
                  theme === 'light' ? 'fi-rr-moon' : 'fi-rr-sun'
                } text-[0.95rem] leading-none`}
              />
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <i
                aria-hidden="true"
                className="fi fi-rr-bell text-[0.95rem] leading-none"
              />
            </button>

            {/* User Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-haspopup="true"
                aria-expanded={profileOpen}
                className="flex items-center gap-2.5 rounded-md p-1.5 transition hover:bg-slate-100"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0f766e] text-sm font-bold text-white">
                  {initial}
                </div>
                <div className="hidden text-left md:block">
                  <div className="text-[0.84rem] font-bold leading-tight text-slate-900">
                    {user.name}
                  </div>
                  <span className="mt-0.5 inline-block rounded bg-[#f0fdfa] px-1.5 py-0.5 text-[0.62rem] font-bold text-[#0f766e]">
                    {roleBadge}
                  </span>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-lg border border-slate-200 bg-white py-2 shadow-xl">
                  <div className="px-4 py-2">
                    <div className="text-sm font-bold text-slate-900">
                      {user.name}
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      {user.email}
                    </div>
                    <span className="mt-1.5 inline-block rounded bg-green-100 px-2 py-0.5 text-[0.65rem] font-bold text-green-800">
                      {roleBadge}
                    </span>
                  </div>
                  <div className="my-1.5 h-px bg-slate-200" />
                  <Link
                    href={isSuperAdmin ? '/admin/profile' : '/society/my-profile'}
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0f766e]"
                  >
                    <i
                      aria-hidden="true"
                      className="fi fi-rr-user text-sm leading-none"
                    />
                    <span>My Profile</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    <i
                      aria-hidden="true"
                      className="fi fi-rr-sign-out-alt text-sm leading-none"
                    />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
