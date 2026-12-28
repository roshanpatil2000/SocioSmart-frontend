'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type ReportType =
  | 'monthly_finance'
  | 'billing'
  | 'collection'
  | 'outstanding'
  | 'expense'
  | 'income'
  | 'income_vs_expense';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
  city: string;
  registrationNo: string | null;
  currencySymbol: string;
}

interface BuildingOption {
  id: number;
  name: string;
}

interface ReportResponse {
  societies: SocietyOption[];
  selectedSociety: SocietyOption | null;
  reportType: ReportType;
  availableYears: number[];
  buildings: BuildingOption[];
  totals: Record<string, number>;
  rows: Record<string, unknown>[];
}

const REPORT_TABS: { key: ReportType; label: string }[] = [
  { key: 'monthly_finance', label: 'Month-Wise Financial' },
  { key: 'billing', label: 'Maintenance Billing' },
  { key: 'collection', label: 'Payments & Collections' },
  { key: 'outstanding', label: 'Outstanding Dues Aging' },
  { key: 'expense', label: 'Operational Expenses' },
  { key: 'income', label: 'Society Incomes' },
  { key: 'income_vs_expense', label: 'Income vs Expense' },
];

const MONTHS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

function formatMoney(value: unknown, symbol = '₹'): string {
  return `${symbol}${Number(value ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: unknown): string {
  if (!value) return '—';
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const BILL_CATEGORY_LABELS: Record<string, string> = {
  maintenance: 'Maintenance',
  yearly_fund: 'Yearly Fund',
  event: 'Event',
  penalty: 'Penalty',
};

const BILL_CATEGORY_BADGE: Record<string, string> = {
  maintenance: 'bg-[#0f766e]/10 text-[#0f766e]',
  yearly_fund: 'bg-blue-100 text-blue-800',
  event: 'bg-purple-100 text-purple-800',
  penalty: 'bg-red-100 text-red-700',
};

function exportRowsToCsv(
  filename: string,
  rows: Record<string, unknown>[],
) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function GlobalReports() {
  const [data, setData] = useState<ReportResponse | null>(null);
  const [societyId, setSocietyId] = useState('');
  const [reportType, setReportType] = useState<ReportType>('monthly_finance');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [buildingId, setBuildingId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const loadReport = useCallback(
    async (overrides?: {
      societyId?: string;
      reportType?: ReportType;
      year?: string;
      month?: string;
      dateFrom?: string;
      dateTo?: string;
      buildingId?: string;
      statusFilter?: string;
      categoryFilter?: string;
    }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        const sId = overrides?.societyId ?? societyId;
        const rType = overrides?.reportType ?? reportType;
        const yr = overrides?.year ?? year;
        const mo = overrides?.month ?? month;
        const df = overrides?.dateFrom ?? dateFrom;
        const dt = overrides?.dateTo ?? dateTo;
        const bId = overrides?.buildingId ?? buildingId;
        const st = overrides?.statusFilter ?? statusFilter;
        const cat = overrides?.categoryFilter ?? categoryFilter;

        if (sId) params.set('societyId', sId);
        params.set('report', rType);
        if (yr) params.set('year', yr);
        if (mo && mo !== 'all') params.set('month', mo);
        if (df) params.set('dateFrom', df);
        if (dt) params.set('dateTo', dt);
        if (bId) params.set('buildingId', bId);
        if (st) params.set('status', st);
        if (cat) params.set('category', cat);

        const token = getToken();
        const res = await apiRequest<ReportResponse>(
          `/billing/reports?${params.toString()}`,
          {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          },
        );
        setData(res);
        if (res.selectedSociety) {
          setSocietyId(String(res.selectedSociety.id));
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Failed to load global reports.',
        );
      } finally {
        setLoading(false);
      }
    },
    [
      societyId,
      reportType,
      year,
      month,
      dateFrom,
      dateTo,
      buildingId,
      statusFilter,
      categoryFilter,
    ],
  );

  useEffect(() => {
    let active = true;
    const token = getToken();
    const params = new URLSearchParams({
      report: 'monthly_finance',
      year: String(new Date().getFullYear()),
    });

    apiRequest<ReportResponse>(`/billing/reports?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.selectedSociety) {
          setSocietyId(String(res.selectedSociety.id));
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load global reports.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const soc = data?.selectedSociety;
  const symbol = soc?.currencySymbol ?? '₹';
  const rows = data?.rows ?? [];
  const totals = data?.totals ?? {};
  const isPeriodReport =
    reportType === 'monthly_finance' || reportType === 'income_vs_expense';

  if (loading && !data) {
    return <SkeletonPage />;
  }

  return (
    <div className="space-y-5 print:space-y-4 print:text-slate-900">
      {/* Print-Only Formal Header (improved over PHP print preview) */}
      <div className="hidden border-b-2 border-slate-900 pb-3 print:flex print:items-start print:justify-between print:gap-4">
        <div>
          <div className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
            {soc?.name ?? 'SocioSmart Housing Society'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Code: <strong className="text-slate-900">{soc?.code ?? '—'}</strong>
            {soc?.registrationNo ? ` • Reg No: ${soc.registrationNo}` : ''}
            {soc?.city ? ` • ${soc.city}` : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
            {REPORT_TABS.find((t) => t.key === reportType)?.label}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-600">
            Generated on{' '}
            {new Date().toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
          <div className="text-[10px] text-slate-500">
            Platform Owner / Super Admin Console
          </div>
        </div>
      </div>

      {/* Screen Header (PHP screenshot parity) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end print:hidden">
        <div>
          {soc && (
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0f766e]">
                {soc.code}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {soc.name}
              </span>
            </div>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Global Reports
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Consolidated operational ledger, financial statements, and
            collections intelligence per society.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!rows.length}
            onClick={() =>
              exportRowsToCsv(
                `${soc?.code ?? 'society'}-${reportType}.csv`,
                rows,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-download text-[11px] leading-none"
            />
            <span>Export CSV</span>
          </button>
          <Link
            href="/admin/billing"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-credit-card text-[11px] leading-none"
            />
            <span>Society Billing</span>
          </Link>
        </div>
      </div>

      {flash && (
        <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <span>{flash}</span>
          <button
            type="button"
            onClick={() => setFlash(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Select Society Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center print:hidden">
        <div className="w-full max-w-md">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Select Society
          </label>
          <select
            aria-label="Select society"
            value={societyId}
            disabled={loading || !data?.societies.length}
            onChange={(e) => {
              const next = e.target.value;
              setSocietyId(next);
              void loadReport({ societyId: next });
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0f766e] focus:outline-none"
          >
            {(data?.societies ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code}) — {s.city}
              </option>
            ))}
          </select>
        </div>
        {soc && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              <span className="h-2 w-2 rounded-full bg-green-500" />
              <span>Active Scope</span>
            </div>
            <div className="mt-0.5 text-sm font-bold text-slate-900">
              {soc.name}
            </div>
          </div>
        )}
      </div>

      {/* 7 Report Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {REPORT_TABS.map((tab) => {
          const active = reportType === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setReportType(tab.key);
                void loadReport({ reportType: tab.key });
              }}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'border-[#0f766e] bg-[#0f766e] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm print:hidden">
        {isPeriodReport ? (
          <>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Year
              </label>
              <select
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  void loadReport({ year: e.target.value });
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
              >
                {(data?.availableYears ?? [new Date().getFullYear()]).map(
                  (y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Month
              </label>
              <select
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  void loadReport({ month: e.target.value });
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
              >
                <option value="all">All Months</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                From Date
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                To Date
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
              />
            </div>
            {reportType !== 'expense' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Building
                </label>
                <select
                  value={buildingId}
                  onChange={(e) => setBuildingId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                >
                  <option value="">All Buildings</option>
                  {(data?.buildings ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {reportType === 'billing' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="partial">Partial</option>
                  <option value="pending">Pending</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>
            )}
            {(reportType === 'billing' || reportType === 'outstanding') && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Category
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                >
                  <option value="">All Categories</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="yearly_fund">Yearly Fund</option>
                  <option value="event">Event</option>
                  <option value="penalty">Penalty</option>
                </select>
              </div>
            )}
            <button
              type="button"
              onClick={() => void loadReport()}
              className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f]"
            >
              Apply Filters
            </button>
          </>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 print:gap-2.5">
        {isPeriodReport && (
          <>
            <KpiCard
              label="Total Inflow"
              value={formatMoney(totals.inflow, symbol)}
              sub="Maint + Other Receipts"
              tone="green"
            />
            <KpiCard
              label="Total Outflows"
              value={formatMoney(totals.expense, symbol)}
              sub="Operational Outlays"
              tone="amber"
            />
            <KpiCard
              label="Net Surplus / Deficit"
              value={formatMoney(totals.net, symbol)}
              sub="Inflows - Outflows"
              tone={Number(totals.net ?? 0) < 0 ? 'red' : 'teal'}
            />
            <KpiCard
              label="Pending Dues"
              value={formatMoney(totals.pendingMaintenance, symbol)}
              sub={`${totals.pendingUnits ?? 0} Units Pending`}
              tone="red"
            />
          </>
        )}
        {reportType === 'billing' && (
          <>
            <KpiCard
              label="Total Billed"
              value={formatMoney(totals.billed, symbol)}
              tone="teal"
            />
            <KpiCard
              label="Total Paid"
              value={formatMoney(totals.paid, symbol)}
              tone="green"
            />
            <KpiCard
              label="Balance Due"
              value={formatMoney(totals.balance, symbol)}
              tone="red"
            />
            <KpiCard label="Records" value={String(rows.length)} tone="teal" />
          </>
        )}
        {(reportType === 'collection' || reportType === 'income') && (
          <>
            <KpiCard
              label="Total Collected"
              value={formatMoney(totals.collected, symbol)}
              tone="green"
            />
            <KpiCard label="Receipts" value={String(rows.length)} tone="teal" />
          </>
        )}
        {reportType === 'outstanding' && (
          <>
            <KpiCard
              label="Total Due"
              value={formatMoney(totals.totalDue, symbol)}
              tone="amber"
            />
            <KpiCard
              label="Overdue Amount"
              value={formatMoney(totals.overdue, symbol)}
              tone="red"
            />
            <KpiCard
              label="Unpaid Bills"
              value={String(rows.length)}
              tone="teal"
            />
          </>
        )}
        {reportType === 'expense' && (
          <>
            <KpiCard
              label="Total Expenses"
              value={formatMoney(totals.expense, symbol)}
              tone="amber"
            />
            <KpiCard label="Entries" value={String(rows.length)} tone="teal" />
          </>
        )}
      </div>

      {/* Report Data Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:overflow-visible print:rounded-lg print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 print:px-3 print:py-2">
          <div className="text-sm font-bold text-slate-900 print:text-xs">
            {REPORT_TABS.find((t) => t.key === reportType)?.label}
            {soc ? ` — ${soc.name}` : ''}
          </div>
          <span className="text-xs font-semibold text-slate-500 print:text-[10px]">
            {rows.length} {rows.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[640px] text-left text-sm print:min-w-0 print:text-[11px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                {isPeriodReport && (
                  <>
                    <th className="px-5 py-3">Period</th>
                    <th className="px-5 py-3">Inflow</th>
                    <th className="px-5 py-3">Expenses</th>
                    <th className="px-5 py-3">Net Balance</th>
                  </>
                )}
                {reportType === 'billing' && (
                  <>
                    <th className="px-5 py-3">Bill #</th>
                    <th className="px-5 py-3">Unit / Building</th>
                    <th className="px-5 py-3">Month</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">Paid</th>
                    <th className="px-5 py-3">Balance</th>
                    <th className="px-5 py-3">Status</th>
                  </>
                )}
                {(reportType === 'collection' || reportType === 'income') && (
                  <>
                    <th className="px-5 py-3">Receipt #</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Unit / Building</th>
                    <th className="px-5 py-3">Bill #</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Amount</th>
                  </>
                )}
                {reportType === 'outstanding' && (
                  <>
                    <th className="px-5 py-3">Bill #</th>
                    <th className="px-5 py-3">Unit / Building</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Days Overdue</th>
                    <th className="px-5 py-3">Balance Due</th>
                    <th className="px-5 py-3">Status</th>
                  </>
                )}
                {reportType === 'expense' && (
                  <>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Title</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Notes</th>
                    <th className="px-5 py-3">Amount</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    Loading report data...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    No records found for this report and filter selection.
                  </td>
                </tr>
              ) : (
                rows.map((row, i) => (
                  <tr key={String(row.id ?? row.periodMonth ?? i)} className="hover:bg-slate-50">
                    {isPeriodReport && (
                      <>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {String(row.periodMonth)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-green-600">
                          {formatMoney(row.totalInflow, symbol)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-amber-600">
                          {formatMoney(row.totalExpense, symbol)}
                        </td>
                        <td
                          className={`px-5 py-3 font-bold ${
                            Number(row.netBalance ?? 0) < 0
                              ? 'text-red-500'
                              : 'text-[#0f766e]'
                          }`}
                        >
                          {formatMoney(row.netBalance, symbol)}
                        </td>
                      </>
                    )}
                    {reportType === 'billing' && (
                      <>
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                          <div>{String(row.billNumber)}</div>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              BILL_CATEGORY_BADGE[
                                String(row.category ?? 'maintenance')
                              ] ?? 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {BILL_CATEGORY_LABELS[
                              String(row.category ?? 'maintenance')
                            ] ?? String(row.category ?? 'maintenance')}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {String(row.unitNumber)} ({String(row.buildingName)})
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {String(row.billingMonth)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {formatMoney(row.amount, symbol)}
                        </td>
                        <td className="px-5 py-3 text-green-600">
                          {formatMoney(row.paidAmount, symbol)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-red-500">
                          {formatMoney(row.balanceDue, symbol)}
                        </td>
                        <td className="px-5 py-3 capitalize text-slate-700">
                          {String(row.status)}
                        </td>
                      </>
                    )}
                    {(reportType === 'collection' || reportType === 'income') && (
                      <>
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                          {String(row.receiptNumber)}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {formatDate(row.paidAt)}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {String(row.unitNumber)} ({String(row.buildingName)})
                        </td>
                        <td className="px-5 py-3 font-mono text-slate-600">
                          {String(row.billNumber)}
                        </td>
                        <td className="px-5 py-3 uppercase text-slate-700">
                          {String(row.method)}
                        </td>
                        <td className="px-5 py-3 font-bold text-green-600">
                          {formatMoney(row.amount, symbol)}
                        </td>
                      </>
                    )}
                    {reportType === 'outstanding' && (
                      <>
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                          <div>{String(row.billNumber)}</div>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              BILL_CATEGORY_BADGE[
                                String(row.category ?? 'maintenance')
                              ] ?? 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {BILL_CATEGORY_LABELS[
                              String(row.category ?? 'maintenance')
                            ] ?? String(row.category ?? 'maintenance')}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {String(row.unitNumber)} ({String(row.buildingName)})
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {formatDate(row.dueDate)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-red-500">
                          {String(row.daysOverdue)} days
                        </td>
                        <td className="px-5 py-3 font-bold text-red-500">
                          {formatMoney(row.balanceDue, symbol)}
                        </td>
                        <td className="px-5 py-3 capitalize text-slate-700">
                          {String(row.status)}
                        </td>
                      </>
                    )}
                    {reportType === 'expense' && (
                      <>
                        <td className="px-5 py-3 text-slate-700">
                          {formatDate(row.expenseDate)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {String(row.title)}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {String(row.category)}
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          {String(row.notes ?? '—')}
                        </td>
                        <td className="px-5 py-3 font-bold text-amber-600">
                          {formatMoney(row.amount, symbol)}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Footer Actions (PHP screenshot parity) */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1 print:hidden">
        <button
          type="button"
          onClick={async () => {
            if (navigator.clipboard) {
              await navigator.clipboard.writeText(window.location.href);
              setFlash('Report link copied to clipboard.');
            }
          }}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <i
            aria-hidden="true"
            className="fi fi-rr-share text-[11px] leading-none"
          />
          <span>Share Report</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
        >
          <i
            aria-hidden="true"
            className="fi fi-rr-print text-[11px] leading-none"
          />
          <span>Print Report</span>
        </button>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone: 'green' | 'amber' | 'red' | 'teal';
}) {
  const color =
    tone === 'green'
      ? 'text-green-500'
      : tone === 'amber'
        ? 'text-amber-500'
        : tone === 'red'
          ? 'text-red-500'
          : 'text-[#0f766e]';
  return (
    <SpotlightCard className="p-5 print:rounded-lg print:p-3 print:shadow-none">
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 print:text-[9px]">
        {label}
      </div>
      <div className={`mt-1.5 text-2xl font-extrabold print:mt-1 print:text-base ${color}`}>
        {value}
      </div>
      {sub && (
        <div className={`mt-1 text-[11px] font-medium print:text-[9px] ${color}`}>
          {sub}
        </div>
      )}
    </SpotlightCard>
  );
}
