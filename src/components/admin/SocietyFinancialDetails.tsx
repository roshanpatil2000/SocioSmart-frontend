'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FILTER_SELECT_CLASS,
  TableFilterBar,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type DrillTab = 'collection' | 'pending' | 'expense';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
  city: string;
  currencySymbol: string;
}

interface BillRow {
  id: number;
  billNumber: string;
  billingMonth: string;
  category?: string;
  amount: string | number;
  paidAmount: string | number;
  dueDate: string;
  status: string;
  notes?: string | null;
  unit: { id: number; unitNumber: string; wing: { name: string } | null };
}

interface PaymentRow {
  id: number;
  receiptNumber: string;
  amount: string | number;
  method: string;
  reference: string | null;
  paidAt: string;
  unit: { id: number; unitNumber: string };
  bill: { id: number; billNumber: string } | null;
}

interface ExpenseRow {
  id: number;
  title: string;
  category: string;
  amount: string | number;
  expenseDate: string;
  notes?: string | null;
  status: string;
}

interface BillingSummary {
  societies: SocietyOption[];
  selectedSociety: SocietyOption | null;
  kpis: {
    totalCollection: number;
    totalBilled: number;
    totalPending: number;
    totalExpenses: number;
    currentBalance: number;
    totalBillsCount: number;
    paidBillsCount: number;
    overdueBillsCount: number;
  };
  bills: BillRow[];
  payments: PaymentRow[];
  expenses: ExpenseRow[];
}

function formatMoney(value: number | string, symbol = '₹'): string {
  return `${symbol}${Number(value ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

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

export function SocietyFinancialDetails({ societyId }: { societyId: string }) {
  const [data, setData] = useState<BillingSummary | null>(null);
  const [tab, setTab] = useState<DrillTab>('collection');
  const [search, setSearch] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const token = getToken();
    apiRequest<BillingSummary>(`/billing/summary?societyId=${societyId}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load financial drill-down.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [societyId]);

  const soc = data?.selectedSociety;
  const symbol = soc?.currencySymbol ?? '₹';

  const pendingBills = useMemo(
    () =>
      (data?.bills ?? []).filter(
        (b) =>
          ['pending', 'partial', 'overdue'].includes(b.status) &&
          Number(b.amount) - Number(b.paidAmount) > 0,
      ),
    [data?.bills],
  );

  const activeExpenses = useMemo(
    () => (data?.expenses ?? []).filter((e) => e.status !== 'cancelled'),
    [data?.expenses],
  );

  const expenseCategories = useMemo(
    () =>
      Array.from(
        new Set(activeExpenses.map((e) => e.category).filter(Boolean)),
      ).sort(),
    [activeExpenses],
  );

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const p of data?.payments ?? []) {
      const y = new Date(p.paidAt).getFullYear();
      if (Number.isFinite(y)) years.add(y);
    }
    for (const b of pendingBills) {
      const y = new Date(b.dueDate).getFullYear();
      if (Number.isFinite(y)) years.add(y);
    }
    for (const e of activeExpenses) {
      const y = new Date(e.expenseDate).getFullYear();
      if (Number.isFinite(y)) years.add(y);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [data?.payments, pendingBills, activeExpenses]);

  const matchesDate = (iso: string) => {
    if (!yearFilter && !monthFilter) return true;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return false;
    if (yearFilter && String(d.getFullYear()) !== yearFilter) return false;
    if (monthFilter && String(d.getMonth() + 1) !== monthFilter) return false;
    return true;
  };

  const q = search.trim().toLowerCase();

  const filteredPayments = useMemo(() => {
    return (data?.payments ?? []).filter((p) => {
      if (filterValue && p.method.toLowerCase() !== filterValue) return false;
      if (!matchesDate(p.paidAt)) return false;
      if (!q) return true;
      return (
        p.receiptNumber.toLowerCase().includes(q) ||
        p.unit.unitNumber.toLowerCase().includes(q) ||
        (p.bill?.billNumber ?? '').toLowerCase().includes(q) ||
        p.method.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.payments, filterValue, yearFilter, monthFilter, q]);

  const filteredPending = useMemo(() => {
    return pendingBills.filter((b) => {
      if (filterValue && (b.category ?? 'maintenance') !== filterValue)
        return false;
      if (statusFilter && b.status !== statusFilter) return false;
      if (!matchesDate(b.dueDate)) return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.unit.unitNumber.toLowerCase().includes(q) ||
        b.billingMonth.toLowerCase().includes(q) ||
        (b.notes ?? '').toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBills, filterValue, statusFilter, yearFilter, monthFilter, q]);

  const filteredExpenses = useMemo(() => {
    return activeExpenses.filter((e) => {
      if (filterValue && e.category !== filterValue) return false;
      if (!matchesDate(e.expenseDate)) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.notes ?? '').toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeExpenses, filterValue, yearFilter, monthFilter, q]);

  const hasFilters = Boolean(
    search.trim() || filterValue || yearFilter || monthFilter || statusFilter,
  );

  const tabTitle =
    tab === 'collection'
      ? 'Collection Details'
      : tab === 'pending'
        ? 'Pending Details'
        : 'Expense Details';

  const tabTotal =
    tab === 'collection'
      ? filteredPayments.reduce((s, p) => s + Number(p.amount), 0)
      : tab === 'pending'
        ? filteredPending.reduce(
            (s, b) => s + Math.max(0, Number(b.amount) - Number(b.paidAmount)),
            0,
          )
        : filteredExpenses.reduce((s, e) => s + Number(e.amount), 0);

  const tabTotalColor =
    tab === 'collection'
      ? 'text-green-600'
      : tab === 'pending'
        ? 'text-red-500'
        : 'text-amber-600';

  const tabTotalLabel =
    tab === 'collection'
      ? 'Total Collection:'
      : tab === 'pending'
        ? 'Total Pending:'
        : 'Total Expenses:';

  return (
    <div className="space-y-5 print:space-y-4 print:text-slate-900">
      {/* Print-Only Formal Header */}
      <div className="hidden border-b-2 border-slate-900 pb-3 print:flex print:items-start print:justify-between print:gap-4">
        <div>
          <div className="text-lg font-extrabold uppercase tracking-tight text-slate-900">
            {soc?.name ?? 'SocioSmart Housing Society'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-600">
            Code: <strong className="text-slate-900">{soc?.code ?? '—'}</strong>
            {soc?.city ? ` • ${soc.city}` : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
            {tabTitle}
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

      {/* Header */}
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
            Financial Drill-Down
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Itemized collection receipts, pending dues, and operational expenses
            for this society.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-document text-[11px] leading-none"
            />
            <span>Global Reports</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d655f]"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-print text-[11px] leading-none"
            />
            <span>Print</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* 3 Drill-Down Tabs with Counts */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <TabButton
          active={tab === 'collection'}
          label="Collection Details"
          count={data?.payments.length ?? 0}
          onClick={() => {
            setTab('collection');
            setFilterValue('');
          }}
        />
        <TabButton
          active={tab === 'pending'}
          label="Pending Details"
          count={pendingBills.length}
          onClick={() => {
            setTab('pending');
            setFilterValue('');
          }}
        />
        <TabButton
          active={tab === 'expense'}
          label="Expense Details"
          count={activeExpenses.length}
          onClick={() => {
            setTab('expense');
            setFilterValue('');
          }}
        />
      </div>

      {/* Reusable Search & Filter Bar */}
      <div className="print:hidden">
        <TableFilterBar
          searchLabel={
            tab === 'collection'
              ? 'Search Receipts'
              : tab === 'pending'
                ? 'Search Bills'
                : 'Search Expenses'
          }
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={
            tab === 'collection'
              ? 'Receipt #, unit, bill # or method...'
              : tab === 'pending'
                ? 'Bill #, unit, month or notes...'
                : 'Title, category or notes...'
          }
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch('');
            setFilterValue('');
            setYearFilter('');
            setMonthFilter('');
            setStatusFilter('');
          }}
          filters={
            <>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Year
                </label>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">All Years</option>
                  {availableYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Month
                </label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className={FILTER_SELECT_CLASS}
                >
                  <option value="">All Months</option>
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {tab === 'collection' ? 'Method' : 'Category'}
                </label>
                <select
                  value={filterValue}
                  onChange={(e) => setFilterValue(e.target.value)}
                  className={FILTER_SELECT_CLASS}
                >
                  {tab === 'collection' ? (
                    <>
                      <option value="">All Methods</option>
                      <option value="upi">UPI</option>
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="cash">Cash</option>
                    </>
                  ) : tab === 'pending' ? (
                    <>
                      <option value="">All Categories</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="yearly_fund">Yearly Fund</option>
                      <option value="event">Event</option>
                      <option value="penalty">Penalty</option>
                    </>
                  ) : (
                    <>
                      <option value="">All Categories</option>
                      {expenseCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              {tab === 'pending' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Status
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className={FILTER_SELECT_CLASS}
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="partial">Partial</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              )}
            </>
          }
        />
      </div>

      {/* Drill-Down Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:overflow-visible print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <span className="text-sm font-bold text-slate-900">
            {tabTitle}
            {soc ? ` — ${soc.name}` : ''}
          </span>
          <span className="text-xs font-semibold text-slate-500">
            {tab === 'collection'
              ? filteredPayments.length
              : tab === 'pending'
                ? filteredPending.length
                : filteredExpenses.length}{' '}
            records{' '}
            <span className={`ml-2 font-bold ${tabTotalColor}`}>
              Total: {formatMoney(tabTotal, symbol)}
            </span>
          </span>
        </div>

        <div className="max-h-[520px] overflow-auto print:max-h-none print:overflow-visible">
          <table className="w-full min-w-[640px] text-left text-sm print:min-w-0">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 print:static">
              {tab === 'collection' && (
                <tr>
                  <th className="px-5 py-3">Receipt #</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3">Against Invoice</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Reference</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              )}
              {tab === 'pending' && (
                <tr>
                  <th className="px-5 py-3">Bill #</th>
                  <th className="px-5 py-3">Unit</th>
                  <th className="px-5 py-3">Month</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Balance Due</th>
                </tr>
              )}
              {tab === 'expense' && (
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Title</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Notes</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    Loading financial records...
                  </td>
                </tr>
              ) : tab === 'collection' ? (
                filteredPayments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-8 text-center text-slate-500"
                    >
                      No payment receipts found.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                        {p.receiptNumber}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {formatDate(p.paidAt)}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {p.unit.unitNumber}
                      </td>
                      <td className="px-5 py-3 font-mono text-slate-600">
                        {p.bill?.billNumber ?? '—'}
                      </td>
                      <td className="px-5 py-3 uppercase text-slate-700">
                        {p.method}
                      </td>
                      <td className="px-5 py-3 text-slate-600">
                        {p.reference ?? '—'}
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-green-600">
                        +{formatMoney(p.amount, symbol)}
                      </td>
                    </tr>
                  ))
                )
              ) : tab === 'pending' ? (
                filteredPending.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-8 text-center text-slate-500"
                    >
                      No pending or overdue bills found.
                    </td>
                  </tr>
                ) : (
                  filteredPending.map((b) => {
                    const bal = Math.max(
                      0,
                      Number(b.amount) - Number(b.paidAmount),
                    );
                    const cat = b.category ?? 'maintenance';
                    return (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900">
                          <div>{b.billNumber}</div>
                          <span
                            className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              BILL_CATEGORY_BADGE[cat] ??
                              'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {BILL_CATEGORY_LABELS[cat] ?? cat}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {b.unit.unitNumber}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {b.billingMonth}
                        </td>
                        <td className="px-5 py-3 text-slate-700">
                          {formatDate(b.dueDate)}
                        </td>
                        <td className="px-5 py-3 capitalize text-slate-700">
                          {b.status}
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-red-500">
                          {formatMoney(bal, symbol)}
                        </td>
                      </tr>
                    );
                  })
                )
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    No operational expenses found.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-700">
                      {formatDate(e.expenseDate)}
                    </td>
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {e.title}
                    </td>
                    <td className="px-5 py-3 text-slate-700">{e.category}</td>
                    <td className="px-5 py-3 text-slate-600">
                      {e.notes ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-amber-600">
                      {formatMoney(e.amount, symbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {!loading &&
              ((tab === 'collection' && filteredPayments.length > 0) ||
                (tab === 'pending' && filteredPending.length > 0) ||
                (tab === 'expense' && filteredExpenses.length > 0)) && (
                <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">
                  <tr>
                    <td
                      colSpan={tab === 'collection' ? 6 : tab === 'pending' ? 5 : 4}
                      className="px-5 py-3 text-right"
                    >
                      {tabTotalLabel}
                    </td>
                    <td className={`px-5 py-3 text-right text-sm font-extrabold ${tabTotalColor}`}>
                      {formatMoney(tabTotal, symbol)}
                    </td>
                  </tr>
                </tfoot>
              )}
          </table>
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
        active
          ? 'border-[#0f766e] bg-[#0f766e] text-white'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <span>{label}</span>
      <span
        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
          active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
        }`}
      >
        {count}
      </span>
    </button>
  );
}
