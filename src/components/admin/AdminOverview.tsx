'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RevenueChart } from '@/components/admin/RevenueChart';
import { Skeleton, SkeletonCardGrid } from '@/components/common/Loaders';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface SocietyRow {
  id: number;
  name: string;
  code: string;
  city: string;
  state: string;
  email: string;
  contactNumber: string;
  status: string;
  _count?: { units?: number; buildings?: number; residents?: number };
  plan?: { price?: string | number | null } | null;
  subscriptionPlan?: { price?: string | number | null } | null;
}

interface BillingSummaryKpis {
  kpis?: {
    totalCollection: number;
    totalBilled: number;
    totalPending: number;
    totalExpenses: number;
    currentBalance: number;
  };
  selectedSociety?: { currencySymbol?: string } | null;
}

function formatMoney(value: number, symbol = '₹'): string {
  return `${symbol}${value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface AuditLogRow {
  id: number;
  action: string;
  details: string | null;
  societyName: string | null;
  ipAddress: string | null;
  createdAt: string;
}

interface DemoRequestRow {
  id: number;
  societyName: string;
  contactPerson: string;
  city: string | null;
  status: string;
  createdAt: string;
}

interface ActiveSubscriptionRow {
  id: number;
  status: string;
  plan?: { price?: string | number | null } | null;
}

interface SubscriptionHistoryRow {
  id: number;
  changeType: string;
  priceApplied: string | number;
  createdAt: string;
  society?: { name?: string; code?: string } | null;
  newPlan?: { name?: string } | null;
}

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function AdminOverview() {
  const [societies, setSocieties] = useState<SocietyRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [leads, setLeads] = useState<DemoRequestRow[]>([]);
  const [subLogs, setSubLogs] = useState<SubscriptionHistoryRow[]>([]);
  const [activeSubs, setActiveSubs] = useState<ActiveSubscriptionRow[]>([]);
  const [billing, setBilling] = useState<BillingSummaryKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();

    Promise.all([
      apiRequest<SocietyRow[]>('/societies', { headers }),
      apiRequest<AuditLogRow[]>('/audit-logs?limit=5', { headers }),
      apiRequest<DemoRequestRow[]>('/demo-requests', { headers }),
      apiRequest<BillingSummaryKpis>('/billing/summary', { headers }).catch(
        () => null,
      ),
      apiRequest<SubscriptionHistoryRow[]>('/subscription-plans/history', {
        headers,
      }).catch(() => []),
      apiRequest<ActiveSubscriptionRow[]>('/subscription-plans/societies', {
        headers,
      }).catch(() => []),
    ])
      .then(
        ([socList, logList, leadList, billingSummary, historyList, subsList]) => {
          if (!active) return;
          setSocieties(socList);
          setLogs(logList);
          setLeads(leadList);
          setBilling(billingSummary);
          setSubLogs(Array.isArray(historyList) ? historyList.slice(0, 5) : []);
          setActiveSubs(Array.isArray(subsList) ? subsList : []);
          setLoading(false);
        },
      )
      .catch((err: unknown) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load dashboard overview.',
        );
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const activeSocieties = societies.filter((s) => s.status === 'active').length;
  const pendingLeads = leads.filter((l) => l.status === 'pending').length;
  const symbol = billing?.selectedSociety?.currencySymbol ?? '₹';

  const managedUnits = societies.reduce(
    (sum, s) => sum + Number(s._count?.units ?? 0),
    0,
  );
  const managedBuildings = societies.reduce(
    (sum, s) => sum + Number(s._count?.buildings ?? 0),
    0,
  );
  const managedResidents = societies.reduce(
    (sum, s) => sum + Number(s._count?.residents ?? 0),
    0,
  );
  const activeSubsCount = activeSubs.filter(
    (s) => s.status === 'active',
  ).length;
  const activeSubRate =
    societies.length > 0
      ? Math.round((activeSubsCount / societies.length) * 100)
      : 0;
  const monthlyMrr = activeSubs
    .filter((s) => s.status === 'active')
    .reduce((sum, s) => sum + Number(s.plan?.price ?? 0), 0);

  const HEALTH_METRICS = [
    {
      label: 'Total Platform Invoicing',
      value: loading
        ? '…'
        : formatMoney(billing?.kpis?.totalBilled ?? 0, symbol),
      sub: 'Across all registered societies',
      valueColor: 'text-slate-900',
    },
    {
      label: 'Total Collections Realized',
      value: loading
        ? '…'
        : formatMoney(billing?.kpis?.totalCollection ?? 0, symbol),
      sub: 'Realized maintenance receipts',
      valueColor: 'text-[#15803d]',
    },
    {
      label: 'Total Outstanding Arrears',
      value: loading
        ? '…'
        : formatMoney(billing?.kpis?.totalPending ?? 0, symbol),
      sub: 'Pending tenant reconciliation',
      valueColor: 'text-[#b91c1c]',
    },
    {
      label: 'Society Operating Expenses',
      value: loading
        ? '…'
        : formatMoney(billing?.kpis?.totalExpenses ?? 0, symbol),
      sub: 'Contractor & utility vouchers',
      valueColor: 'text-[#b45309]',
    },
  ];

  const kpiCards = [
    {
      label: 'Total Societies',
      value: loading ? '…' : String(societies.length),
      sub: loading
        ? 'Registered tenant communities'
        : `${activeSocieties} active communit${activeSocieties === 1 ? 'y' : 'ies'}`,
      icon: 'fi-rr-building',
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Managed Units',
      value: loading ? '…' : managedUnits > 0 ? String(managedUnits) : '—',
      sub:
        managedBuildings > 0 || managedResidents > 0
          ? `${managedBuildings} Blocks • ${managedResidents} Residents`
          : 'Blocks & resident flats',
      icon: 'fi-rr-home',
      iconBg: 'bg-cyan-50 text-cyan-600',
    },
    {
      label: 'Active Subscriptions',
      value: loading ? '…' : String(activeSubsCount),
      sub: loading ? 'Active plans' : `${activeSubRate}% Active coverage`,
      icon: 'fi-rr-credit-card',
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Estimated Monthly MRR',
      value: loading
        ? '…'
        : monthlyMrr > 0
          ? formatMoney(monthlyMrr, symbol)
          : '—',
      sub: 'Recurring platform revenue',
      icon: 'fi-rr-dollar',
      iconBg: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header matching PHP admin/dashboard.php */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#6d28d9]/10 px-2.5 py-1 text-[0.7rem] font-extrabold tracking-[0.5px] text-[#6d28d9]">
              SUPER ADMIN PLATFORM CONSOLE
            </span>
            <span className="text-xs font-semibold text-slate-500">
              Cross-Society Platform Owner
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            SaaS Platform Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Centralized multi-tenant management across all registered housing
            societies.
          </p>
        </div>

        <Link
          href="/admin/societies"
          className="inline-flex w-fit items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
        >
          <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
          <span>Manage Societies</span>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* SaaS Global KPI Cards */}
      {loading ? (
        <SkeletonCardGrid count={4} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="flex items-start justify-between rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                  {card.value}
                </p>
                <p className="mt-1.5 text-xs font-medium text-emerald-700">
                  {card.sub}
                </p>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${card.iconBg}`}
              >
                <i
                  aria-hidden="true"
                  className={`fi ${card.icon} text-lg leading-none`}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Multi-Society Operational Collections & Financial Health */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-900">
          <i
            aria-hidden="true"
            className="fi fi-rr-credit-card text-base leading-none text-[#0f766e]"
          />
          <span>
            Multi-Society Operational Collections &amp; Financial Health
          </span>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3.5"
                >
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="mt-2.5 h-6 w-24" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </div>
              ))
            : HEALTH_METRICS.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3.5"
                >
                  <div className="text-[0.7rem] font-bold uppercase text-slate-500">
                    {metric.label}
                  </div>
                  <div
                    className={`mt-1 text-xl font-extrabold ${metric.valueColor}`}
                  >
                    {metric.value}
                  </div>
                  <div className="mt-1 text-[0.74rem] text-slate-500">
                    {metric.sub}
                  </div>
                </div>
              ))}
        </div>
      </div>

      {/* Charts & Analytics Row (RevenueChart 2/4 | Subscription Logs 1/4 | Audit Logs 1/4) */}
      <div className="grid gap-4 lg:grid-cols-4">
        <RevenueChart />

        {/* Subscription Logs Feed (1/4 width) */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-receipt text-base leading-none text-[#0f766e]"
              />
              <span>Subscription Logs</span>
            </div>
            <Link
              href="/admin/plans"
              className="rounded border border-slate-200 px-2.5 py-1 text-[0.72rem] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="flex-1 divide-y divide-slate-100">
            {loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : subLogs.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No subscription activity yet.
              </div>
            ) : (
              subLogs.map((item) => (
                <div key={item.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold capitalize text-slate-900">
                      {item.changeType.replace(/_/g, ' ')}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-[#0f766e]">
                      {formatMoney(Number(item.priceApplied ?? 0), symbol)}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">
                    {item.newPlan?.name ?? 'Plan'} &bull;{' '}
                    {item.society?.name ?? 'Society'}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    {new Date(item.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Audit & Security Logs Feed (1/4 width) */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-time-past text-base leading-none text-[#0f766e]"
              />
              <span>Audit &amp; Security Logs</span>
            </div>
            <Link
              href="/admin/logs"
              className="rounded border border-slate-200 px-2.5 py-1 text-[0.72rem] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="flex-1 divide-y divide-slate-100">
            {loading ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                Loading audit logs...
              </div>
            ) : logs.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                No recent audit activity recorded.
              </div>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="space-y-0.5 px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-900">
                      {log.action}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  {log.details && (
                    <div className="truncate text-[11px] text-slate-500">
                      {log.details}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-[#0f766e]">
                    <span>{log.societyName ?? 'Global Platform'}</span>
                    <span className="text-slate-400">&bull;</span>
                    <span className="font-mono text-slate-400">
                      IP: {log.ipAddress ?? '—'}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Customer Societies Portfolio Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-building text-base leading-none text-[#0f766e]"
            />
            <span>Customer Societies Portfolio (Multi-Tenant)</span>
          </div>
          <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
            {activeSocieties} Active Communit{activeSocieties === 1 ? 'y' : 'ies'}
          </span>
        </div>
        <div className="max-h-[45vh] overflow-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Society Details</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    Loading societies...
                  </td>
                </tr>
              ) : societies.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No societies registered yet.
                  </td>
                </tr>
              ) : (
                societies.map((soc) => (
                  <tr key={soc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{soc.name}</div>
                      <div className="text-xs text-slate-500">
                        {soc.email} &bull; {soc.contactNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-[#0f766e]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#0f766e]">
                        {soc.code}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">
                        {soc.city}
                      </div>
                      <div className="text-xs text-slate-500">{soc.state}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          soc.status === 'active'
                            ? 'bg-green-100 text-green-800'
                            : soc.status === 'suspended'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {soc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href="/society"
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
                      >
                        <span>Open Society</span>
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-arrow-up-right-from-square text-[10px] leading-none"
                        />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
