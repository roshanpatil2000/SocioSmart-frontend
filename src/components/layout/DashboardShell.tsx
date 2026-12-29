'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { apiRequest } from '@/lib/api';
import {
  getStoredUser,
  getToken,
  logout,
  PORTAL_META,
  type PortalKey,
  type UserProfile,
} from '@/lib/auth';
import { getDashboardRoute, ROLES } from '@/lib/constants';

interface NavItem {
  label: string;
  href: string;
  icon: string;
  children?: NavItem[];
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
    {
      label: 'Society Portal',
      href: '/society',
      icon: 'fi-rr-layout-fluid',
      children: [
        { label: 'Overview', href: '/society', icon: 'fi-rr-apps' },
        { label: 'Society Profile', href: '/society/profile', icon: 'fi-rr-building' },
        { label: 'Blocks', href: '/society/buildings', icon: 'fi-rr-home' },
        { label: 'Wings', href: '/society/wings', icon: 'fi-rr-layout-fluid' },
        { label: 'Floors', href: '/society/floors', icon: 'fi-rr-layers' },
        { label: 'Flats / Units', href: '/society/units', icon: 'fi-rr-grid' },
        { label: 'Members', href: '/society/residents', icon: 'fi-rr-users' },
        { label: 'Chairmen', href: '/society/chairmen', icon: 'fi-rr-user-add' },
        { label: 'Notices', href: '/society/notices', icon: 'fi-rr-megaphone' },
        { label: 'Maintenance & Dues', href: '/society/dues', icon: 'fi-rr-receipt' },
        { label: 'Complaints', href: '/society/complaints', icon: 'fi-rr-exclamation' },
      ],
    },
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
    { label: 'My Subscription Plan', href: '/society/subscription', icon: 'fi-rr-credit-card' },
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
  requiredPortal?: PortalKey;
}

export function DashboardShell({
  children,
  requiredRoles,
  requiredPortal,
}: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(
    pathname.startsWith('/society') ? '/society' : null,
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [themePref, setThemePref] = useState<'light' | 'dark' | 'system'>('system');
  const profileRef = useRef<HTMLDivElement>(null);

  const { societies, activeSocietyId, setActiveSocietyId } = useActiveSociety();

  const canFetchDemoCount = isReady && user?.role === ROLES.SUPER_ADMIN;
  const { data: demoRequests = [] } = useQuery<{ status: string }[]>({
    queryKey: ['nav-demo-requests'],
    enabled: canFetchDemoCount,
    staleTime: 60_000,
    queryFn: () => {
      const token = getToken();
      return apiRequest<{ status: string }[]>('/demo-requests', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }).catch(() => []);
    },
  });
  const newInquiryCount = demoRequests.filter(
    (r) => r.status === 'pending' || r.status === 'new',
  ).length;

  useEffect(() => {
    const token = getToken();
    const storedUser = getStoredUser();

    if (!token || !storedUser) {
      router.replace('/login');
      return;
    }

    const hasPortalAccess =
      !requiredPortal ||
      storedUser.role === ROLES.SUPER_ADMIN ||
      (storedUser.availablePortals ?? []).includes(requiredPortal);

    const hasRoleAccess =
      !requiredRoles ||
      requiredRoles.length === 0 ||
      storedUser.role === ROLES.SUPER_ADMIN ||
      requiredRoles.includes(storedUser.role);

    if (!hasPortalAccess || !hasRoleAccess) {
      router.replace(getDashboardRoute(storedUser.role));
      return;
    }

    // Read session and saved theme from localStorage after mount to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(storedUser);
    setProfileOpen(false);
    setMobileOpen(false);
    const storedTheme = localStorage.getItem('sm_theme');
    const pref: 'light' | 'dark' | 'system' =
      storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : 'system';
    const resolvedTheme =
      pref === 'system'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : pref;
    setThemePref(pref);
    document.documentElement.setAttribute('data-theme', resolvedTheme);
    setSidebarCollapsed(localStorage.getItem('sm_sidebar_collapsed') === 'true');
    setIsReady(true);

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    function handleSystemThemeChange(event: MediaQueryListEvent) {
      const explicit = localStorage.getItem('sm_theme');
      if (explicit === 'dark' || explicit === 'light') return;
      document.documentElement.setAttribute(
        'data-theme',
        event.matches ? 'dark' : 'light',
      );
    }
    media.addEventListener('change', handleSystemThemeChange);
    return () => media.removeEventListener('change', handleSystemThemeChange);
  }, [router, requiredRoles, requiredPortal]);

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
    const nextPref: 'light' | 'dark' | 'system' =
      themePref === 'system'
        ? 'light'
        : themePref === 'light'
          ? 'dark'
          : 'system';
    setThemePref(nextPref);
    if (nextPref === 'system') {
      localStorage.removeItem('sm_theme');
      const systemDark = window.matchMedia(
        '(prefers-color-scheme: dark)',
      ).matches;
      document.documentElement.setAttribute(
        'data-theme',
        systemDark ? 'dark' : 'light',
      );
    } else {
      localStorage.setItem('sm_theme', nextPref);
      document.documentElement.setAttribute('data-theme', nextPref);
    }
  }

  function handleToggleSidebarCollapse() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sm_sidebar_collapsed', String(next));
      return next;
    });
  }

  async function handleSignOut() {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    router.replace('/login');
  }

  if (!isReady || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f5f7] text-sm text-slate-500">
        Loading workspace...
      </div>
    );
  }

  const activePortalRole = pathname.startsWith('/resident')
    ? ROLES.RESIDENT
    : pathname.startsWith('/chairman')
      ? ROLES.BLOCK_CHAIRMAN
      : user.role;
  const navItems = NAV_BY_ROLE[activePortalRole] ?? NAV_BY_ROLE[user.role] ?? [];
  const sectionTitle =
    NAV_SECTION_TITLE[activePortalRole] ??
    NAV_SECTION_TITLE[user.role] ??
    'Navigation';
  const roleBadge = getHeaderRoleBadge(user.role, user.roleTitle);
  const isSuperAdmin = user.role === ROLES.SUPER_ADMIN;
  const isChairman = activePortalRole === ROLES.BLOCK_CHAIRMAN;
  const availablePortals = user.availablePortals ?? [];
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

      {/* Sidebar matching active theme */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col border-r border-slate-200 bg-white text-slate-600 transition-all duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
          sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[254px]'
        } w-[254px] ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-slate-200 ${
            sidebarCollapsed
              ? 'justify-between px-5 lg:justify-center lg:px-0'
              : 'justify-between px-5'
          }`}
        >
          <Link
            href={getDashboardRoute(user.role)}
            className="flex items-center gap-2.5"
            title="SocioSmart"
          >
            <Image
              src="/images/favicon.svg"
              alt="SocioSmart"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-lg"
            />
            <div
              className={`flex flex-col leading-tight ${
                sidebarCollapsed ? 'lg:hidden' : ''
              }`}
            >
              <span className="text-[1.05rem] font-extrabold tracking-tight text-slate-900">
                SocioSmart
              </span>
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.6px] text-slate-500">
                {getPortalTag(user.role)}
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close sidebar"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-cross-small text-lg leading-none"
            />
          </button>
        </div>

        {/* Role / Society Context Box */}
        <div
          className={`px-3.5 pt-4 pb-2 ${sidebarCollapsed ? 'lg:hidden' : ''}`}
        >
          {isSuperAdmin ? (
            <div className="rounded-md border-l-[3px] border-[#6d28d9] bg-[#6d28d9]/10 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#6d28d9]">
                Platform Owner
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-900">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-layers text-xs leading-none text-[#6d28d9]"
                />
                <span className="truncate">All Housing Societies</span>
              </div>
            </div>
          ) : isChairman ? (
            <div className="rounded-md border-l-[3px] border-[#0284c7] bg-[#0284c7]/10 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#0284c7]">
                Assigned Block
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-900">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-building text-xs leading-none text-[#0284c7]"
                />
                <span className="truncate">{user.societyName ?? 'Block'}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-md border-l-[3px] border-[#0f766e] bg-[#0f766e]/10 px-3 py-2.5">
              <div className="text-[0.68rem] font-bold uppercase tracking-wide text-[#0f766e]">
                Active Society
              </div>
              <div className="mt-1 flex items-center gap-2 text-[0.84rem] font-bold text-slate-900">
                <i
                  aria-hidden="true"
                  className="fi fi-rr-building text-xs leading-none text-[#0f766e]"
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
          <div
            className={`mb-2 px-3 text-[0.68rem] font-bold uppercase tracking-[0.8px] text-slate-500 ${
              sidebarCollapsed ? 'lg:hidden' : ''
            }`}
          >
            {sectionTitle}
          </div>
          <div className="space-y-0.5">
            {navItems.map((item) => {
              if (item.children && item.children.length > 0) {
                const isGroupActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                const isExpanded =
                  expandedGroup === item.href || isGroupActive;

                return (
                  <div key={item.href}>
                    <button
                      type="button"
                      title={item.label}
                      onClick={() =>
                        setExpandedGroup((prev) =>
                          prev === item.href ? null : item.href,
                        )
                      }
                      className={`flex w-full items-center rounded-md py-2.5 text-[0.86rem] font-medium transition ${
                        sidebarCollapsed
                          ? 'gap-3 px-3 lg:justify-center lg:px-0'
                          : 'justify-between px-3'
                      } ${
                        isGroupActive
                          ? 'bg-[#0f766e]/10 text-[#0f766e]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-3 truncate">
                        <i
                          aria-hidden="true"
                          className={`fi ${item.icon} w-4 shrink-0 text-center text-[0.95rem] leading-none`}
                        />
                        <span
                          className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <i
                        aria-hidden="true"
                        className={`fi ${
                          isExpanded
                            ? 'fi-rr-angle-small-down'
                            : 'fi-rr-angle-small-right'
                        } text-sm leading-none ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                      />
                    </button>

                    {isExpanded && !sidebarCollapsed && (
                      <div className="mt-0.5 ml-4 space-y-0.5 border-l border-slate-200 pl-2.5">
                        {item.children.map((child) => {
                          const childIsRoot =
                            child.href === '/admin' ||
                            child.href === '/society' ||
                            child.href === '/chairman' ||
                            child.href === '/resident';
                          const isChildActive = childIsRoot
                            ? pathname === child.href
                            : pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);

                          const childHref =
                            isSuperAdmin &&
                            activeSocietyId &&
                            child.href.startsWith('/society')
                              ? `${child.href}?id=${activeSocietyId}`
                              : child.href;

                          return (
                            <Link
                              key={child.href}
                              href={childHref}
                              onClick={() => setMobileOpen(false)}
                              className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.82rem] font-medium transition ${
                                isChildActive
                                  ? 'bg-[#0f766e] text-white'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                            >
                              <i
                                aria-hidden="true"
                                className={`fi ${child.icon} w-3.5 shrink-0 text-center text-xs leading-none`}
                              />
                              <span className="truncate">{child.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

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
                  title={item.label}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center rounded-md py-2.5 text-[0.86rem] font-medium transition ${
                    sidebarCollapsed
                      ? 'gap-3 px-3 lg:justify-center lg:px-0'
                      : 'gap-3 px-3'
                  } ${
                    isActive
                      ? 'bg-[#0f766e] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <i
                    aria-hidden="true"
                    className={`fi ${item.icon} w-4 shrink-0 text-center text-[0.95rem] leading-none`}
                  />
                  <span
                    className={`flex-1 truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}
                  >
                    {item.label}
                  </span>
                  {item.href === '/admin/demo-requests' &&
                    newInquiryCount > 0 &&
                    !sidebarCollapsed && (
                      <span
                        className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${
                          isActive
                            ? 'bg-white/25 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {newInquiryCount}
                      </span>
                    )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Bottom Logout */}
        <div className="shrink-0 border-t border-slate-200 p-3">
          <button
            type="button"
            title="Logout"
            onClick={handleSignOut}
            className={`flex w-full items-center rounded-md py-2.5 text-[0.86rem] font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 ${
              sidebarCollapsed
                ? 'gap-3 px-3 lg:justify-center lg:px-0'
                : 'gap-3 px-3'
            }`}
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-sign-out-alt w-4 shrink-0 text-center text-[0.95rem] leading-none"
            />
            <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md transition-colors lg:px-6">
          <div className="flex items-center gap-3">
            {/* Mobile Drawer Toggle */}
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

            {/* Desktop Collapse Toggle */}
            <button
              type="button"
              onClick={handleToggleSidebarCollapse}
              className="hidden h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 lg:flex"
              aria-label={
                sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
              }
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <i
                aria-hidden="true"
                className={`fi ${
                  sidebarCollapsed
                    ? 'fi-rr-indent'
                    : 'fi-rr-outdent'
                } text-[0.95rem] leading-none`}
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

            {isSuperAdmin &&
              pathname.startsWith('/society') &&
              societies.length > 1 && (
                <select
                  aria-label="Switch active society"
                  value={activeSocietyId ?? ''}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    if (next > 0) setActiveSocietyId(next);
                  }}
                  className="hidden rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#0f766e] focus:outline-none sm:block"
                >
                  {societies.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              )}
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Mode Toggler (cycles System → Light → Dark) */}
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Theme mode: ${themePref}`}
              title={
                themePref === 'system'
                  ? 'Theme: System (click for Light)'
                  : themePref === 'light'
                    ? 'Theme: Light (click for Dark)'
                    : 'Theme: Dark (click for System)'
              }
              className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <i
                aria-hidden="true"
                className={`fi ${
                  themePref === 'system'
                    ? 'fi-rr-computer'
                    : themePref === 'light'
                      ? 'fi-rr-sun'
                      : 'fi-rr-moon'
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
                  {availablePortals.length > 1 && (
                    <>
                      <div className="my-1.5 h-px bg-slate-200" />
                      <div className="px-4 py-1 text-[0.65rem] font-bold uppercase tracking-wide text-slate-400">
                        Switch Portal
                      </div>
                      {availablePortals.map((portalKey) => {
                        const meta = PORTAL_META[portalKey];
                        return (
                          <Link
                            key={portalKey}
                            href={meta.href}
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-1.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-[#0f766e]"
                          >
                            <i
                              aria-hidden="true"
                              className={`fi ${meta.icon} text-xs leading-none`}
                            />
                            <span>{meta.label}</span>
                          </Link>
                        );
                      })}
                    </>
                  )}
                  <div className="my-1.5 h-px bg-slate-200" />
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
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
