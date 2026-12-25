'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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

const HEALTH_METRICS = [
  {
    label: 'Total Platform Invoicing',
    value: '—',
    sub: 'Across all registered societies',
    valueColor: 'text-slate-900',
  },
  {
    label: 'Total Collections Realized',
    value: '—',
    sub: 'Realized maintenance receipts',
    valueColor: 'text-[#15803d]',
  },
  {
    label: 'Total Outstanding Arrears',
    value: '—',
    sub: 'Pending tenant reconciliation',
    valueColor: 'text-[#b91c1c]',
  },
  {
    label: 'Society Operating Expenses',
    value: '—',
    sub: 'Contractor & utility vouchers',
    valueColor: 'text-[#b45309]',
  },
];

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function AdminOverview() {
  const [societies, setSocieties] = useState<SocietyRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [leads, setLeads] = useState<DemoRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();

    Promise.all([
      apiRequest<SocietyRow[]>('/societies', { headers }),
      apiRequest<AuditLogRow[]>('/audit-logs?limit=5', { headers }),
      apiRequest<DemoRequestRow[]>('/demo-requests', { headers }),
    ])
      .then(([socList, logList, leadList]) => {
        if (!active) return;
        setSocieties(socList);
        setLogs(logList);
        setLeads(leadList);
        setLoading(false);
      })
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
      value: '—',
      sub: 'Blocks & resident flats',
      icon: 'fi-rr-home',
      iconBg: 'bg-cyan-50 text-cyan-600',
    },
    {
      label: 'Demo Inquiries',
      value: loading ? '…' : String(leads.length),
      sub: loading ? 'Incoming leads' : `${pendingLeads} pending review`,
      icon: 'fi-rr-phone-call',
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Estimated Monthly MRR',
      value: '—',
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
          {HEALTH_METRICS.map((metric) => (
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

      {/* Live Demo Leads & Audit Feed Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent Demo Inquiries (2/3 width) */}
        <div className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-phone-call text-base leading-none text-[#0f766e]"
              />
              <span>Recent Demo Inquiries</span>
            </div>
            <Link
              href="/admin/demo-requests"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Society</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-4 py-2.5">City</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      Loading inquiries...
                    </td>
                  </tr>
                ) : leads.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      No demo inquiries yet.
                    </td>
                  </tr>
                ) : (
                  leads.slice(0, 5).map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {lead.societyName}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {lead.contactPerson}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {lead.city ?? '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                          {lead.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Audit & Security Logs Feed (1/3 width) */}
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
