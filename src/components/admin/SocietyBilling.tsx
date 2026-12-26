'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import {
  FILTER_SELECT_CLASS,
  TableFilterBar,
} from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
  city: string;
  currencySymbol: string;
}

interface BhkRule {
  id: number;
  bhkType: string;
  amount: string | number;
  status: string;
}

interface BillRow {
  id: number;
  billNumber: string;
  billingMonth: string;
  amount: string | number;
  paidAmount: string | number;
  dueDate: string;
  status: string;
  notes?: string | null;
  unit: { id: number; unitNumber: string; wing: { name: string } | null };
  items?: { id: number; description: string; amount: string | number }[];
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
  bhkRules: BhkRule[];
  bills: BillRow[];
  payments: PaymentRow[];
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

const BILL_STATUS_BADGE: Record<string, string> = {
  paid: 'bg-green-100 text-green-800',
  partial: 'bg-blue-100 text-blue-800',
  pending: 'bg-amber-100 text-amber-800',
  overdue: 'bg-red-100 text-red-700',
  cancelled: 'bg-slate-200 text-slate-700',
};

export function SocietyBilling() {
  const [data, setData] = useState<BillingSummary | null>(null);
  const [societyId, setSocietyId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  // Invoice filters
  const [billSearch, setBillSearch] = useState('');
  const [billStatusFilter, setBillStatusFilter] = useState('');
  const [billMonthFilter, setBillMonthFilter] = useState('');

  // Modals
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [bhkType, setBhkType] = useState('2BHK');
  const [ruleAmount, setRuleAmount] = useState('');
  const [ruleStatus, setRuleStatus] = useState<'active' | 'inactive'>('active');
  const [savingRule, setSavingRule] = useState(false);
  const [viewBill, setViewBill] = useState<BillRow | null>(null);

  const loadSummary = useCallback(async (selectedSocId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const query = selectedSocId ? `?societyId=${selectedSocId}` : '';
      const res = await apiRequest<BillingSummary>(`/billing/summary${query}`, {
        headers,
      });
      setData(res);
      if (res.selectedSociety) {
        setSocietyId(String(res.selectedSociety.id));
      }
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load society billing.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    apiRequest<BillingSummary>('/billing/summary', { headers })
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
              : 'Failed to load society billing.',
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

  const billingMonths = useMemo(() => {
    const unique = new Set(
      (data?.bills ?? []).map((b) => b.billingMonth).filter(Boolean),
    );
    return Array.from(unique);
  }, [data?.bills]);

  const filteredBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return (data?.bills ?? []).filter((b) => {
      if (billStatusFilter && b.status !== billStatusFilter) return false;
      if (billMonthFilter && b.billingMonth !== billMonthFilter) return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.unit.unitNumber.toLowerCase().includes(q) ||
        b.billingMonth.toLowerCase().includes(q)
      );
    });
  }, [data?.bills, billSearch, billStatusFilter, billMonthFilter]);

  const hasBillFilters = Boolean(
    billSearch.trim() || billStatusFilter || billMonthFilter,
  );

  async function handleSaveRule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!societyId) return;
    setSavingRule(true);
    setError(null);
    setFlash(null);

    try {
      const token = getToken();
      await apiRequest('/billing/bhk-rules', {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          societyId: Number(societyId),
          bhkType: bhkType.trim(),
          amount: Number(ruleAmount),
          status: ruleStatus,
        }),
      });
      setRuleModalOpen(false);
      setFlash(`Maintenance rate for ${bhkType.trim()} saved successfully.`);
      await loadSummary(societyId);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to save maintenance rule.',
      );
    } finally {
      setSavingRule(false);
    }
  }

  async function handleShareReport() {
    const url = window.location.href;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      setFlash('Billing report link copied to clipboard.');
    }
  }

  const soc = data?.selectedSociety;
  const symbol = soc?.currencySymbol ?? '₹';
  const currentBalance = data?.kpis.currentBalance ?? 0;

  return (
    <div className="space-y-5">
      {/* Header (PHP screenshot parity) */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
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
            Society Billing
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Multi-tenant society billing ledger, real-time collections, dues
            aging, and expense reconciliations.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!societyId}
            onClick={() =>
              setFlash(
                'Record Payment endpoint is coming next — use the Invoices table once invoices are generated.',
              )
            }
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-check text-[11px] leading-none"
            />
            <span>Record Payment</span>
          </button>
          <Link
            href="/admin/reports"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-document text-[11px] leading-none"
            />
            <span>View Global Reports</span>
          </Link>
          <Link
            href="/admin/reports"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-stats text-[11px] leading-none"
            />
            <span>Financial Drill-Down</span>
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

      {/* SELECT SOCIETY Card (PHP screenshot parity) */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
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
              void loadSummary(next);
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

      {/* 4 KPI Cards (PHP screenshot parity) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Total Collection
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-green-500">
              {formatMoney(data?.kpis.totalCollection ?? 0, symbol)}
            </div>
            <div className="mt-1 text-xs font-medium text-green-600">
              Realized receipts
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-check text-base leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Total Pending
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-red-500">
              {formatMoney(data?.kpis.totalPending ?? 0, symbol)}
            </div>
            <div className="mt-1 text-xs font-medium text-red-500">
              {data?.kpis.overdueBillsCount ?? 0} overdue bills
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-clock text-base leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Total Expenses
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-amber-500">
              {formatMoney(data?.kpis.totalExpenses ?? 0, symbol)}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Operational outlays
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <i
              aria-hidden="true"
              className="fi fi-rr-dollar text-base leading-none"
            />
          </div>
        </div>

        <div className="flex items-start justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Current Balance
            </div>
            <div
              className={`mt-1.5 text-2xl font-extrabold ${
                currentBalance < 0 ? 'text-red-500' : 'text-[#0f766e]'
              }`}
            >
              {formatMoney(currentBalance, symbol)}
            </div>
            <div
              className={`mt-1 text-xs font-medium ${
                currentBalance < 0 ? 'text-red-500' : 'text-slate-500'
              }`}
            >
              Collections - Expenses
            </div>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
            <i
              aria-hidden="true"
              className="fi fi-rr-credit-card text-base leading-none"
            />
          </div>
        </div>
      </div>

      {/* Maintenance Configuration Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-home text-sm leading-none text-slate-500"
              />
              <span>
                Maintenance Configuration{soc ? ` — ${soc.name}` : ''}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Configure monthly flat maintenance rates by BHK type for automated
              recurring billing.
            </p>
          </div>
          <button
            type="button"
            disabled={!societyId}
            onClick={() => {
              setBhkType('2BHK');
              setRuleAmount('');
              setRuleStatus('active');
              setRuleModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-plus text-[10px] leading-none"
            />
            <span>Add BHK Rate</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">BHK Type</th>
                <th className="px-5 py-3">Monthly Maintenance</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-slate-500">
                    Loading maintenance configuration...
                  </td>
                </tr>
              ) : !data?.bhkRules.length ? (
                <tr>
                  <td colSpan={4} className="px-5 py-6 text-center text-slate-500">
                    No BHK maintenance rules configured for this society yet.
                  </td>
                </tr>
              ) : (
                data.bhkRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-slate-900">
                      {rule.bhkType}
                    </td>
                    <td className="px-5 py-3 font-bold text-slate-900">
                      {formatMoney(rule.amount, symbol)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          rule.status === 'active'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {rule.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setBhkType(rule.bhkType);
                          setRuleAmount(String(rule.amount));
                          setRuleStatus(
                            rule.status === 'inactive' ? 'inactive' : 'active',
                          );
                          setRuleModalOpen(true);
                        }}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
          <i aria-hidden="true" className="fi fi-rr-info text-xs leading-none" />
          <span>
            These rates are used for future maintenance billing. Existing
            invoices will not change when a rate is updated.
          </span>
        </div>
      </div>

      {/* Invoices & Maintenance Bills */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-receipt text-sm leading-none text-slate-500"
            />
            <span>
              Invoices &amp; Maintenance Bills{soc ? ` — ${soc.name}` : ''}
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Showing {filteredBills.length} records
          </span>
        </div>

        <div className="border-b border-slate-200 p-4">
          <TableFilterBar
            searchLabel="Search Invoice / Flat"
            searchValue={billSearch}
            onSearchChange={setBillSearch}
            searchPlaceholder="Search bill #, unit or month..."
            hasFilters={hasBillFilters}
            onReset={() => {
              setBillSearch('');
              setBillStatusFilter('');
              setBillMonthFilter('');
            }}
            fields={[
              {
                label: 'Status',
                control: (
                  <select
                    value={billStatusFilter}
                    onChange={(e) => setBillStatusFilter(e.target.value)}
                    className={FILTER_SELECT_CLASS}
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="partial">Partial</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                ),
              },
              {
                label: 'Billing Month',
                control: (
                  <select
                    value={billMonthFilter}
                    onChange={(e) => setBillMonthFilter(e.target.value)}
                    className={FILTER_SELECT_CLASS}
                  >
                    <option value="">All Months</option>
                    {billingMonths.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                ),
              },
            ]}
          />
        </div>

        <div className="max-h-[55vh] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Bill Number</th>
                <th className="px-4 py-3">Flat / Unit</th>
                <th className="px-4 py-3">Billing Month</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!filteredBills.length ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    No invoices generated for this society yet.
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => {
                  const balance = Math.max(
                    0,
                    Number(bill.amount) - Number(bill.paidAmount),
                  );
                  return (
                    <tr key={bill.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">
                        {bill.billNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {bill.unit.unitNumber}
                        </div>
                        {bill.unit.wing && (
                          <div className="text-xs text-slate-500">
                            Wing {bill.unit.wing.name}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-transparent bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                          {bill.billingMonth}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {formatMoney(bill.amount, symbol)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-green-600">
                        {formatMoney(bill.paidAmount, symbol)}
                      </td>
                      <td
                        className={`px-4 py-3 font-semibold ${
                          balance > 0 ? 'text-red-500' : 'text-slate-500'
                        }`}
                      >
                        {formatMoney(balance, symbol)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {formatDate(bill.dueDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            BILL_STATUS_BADGE[bill.status] ??
                            'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {bill.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewBill(bill)}
                          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Payment Receipts */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <i
              aria-hidden="true"
              className="fi fi-rr-check text-sm leading-none text-slate-500"
            />
            <span>Recent Payment Receipts{soc ? ` — ${soc.name}` : ''}</span>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Latest 10 Realized Transactions
          </span>
        </div>
        <div className="max-h-[50vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Receipt #</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Against Invoice</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data?.payments.length ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No payment receipts recorded for this society yet.
                  </td>
                </tr>
              ) : (
                data.payments.slice(0, 10).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(p.paidAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      Unit {p.unit.unitNumber}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {p.bill?.billNumber ?? '—'}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600">
                      {p.method.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {p.reference || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-green-500">
                      +{formatMoney(p.amount, symbol)}
                    </td>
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
          onClick={() => void handleShareReport()}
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

      {/* Save BHK Rule Modal */}
      {ruleModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setRuleModalOpen(false)}
          >
            <div
              className="animate-pop-in relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setRuleModalOpen(false)}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>
              <h2 className="text-lg font-bold text-slate-900">
                Save BHK Maintenance Rule
              </h2>
              <form onSubmit={handleSaveRule} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    BHK Type *
                  </label>
                  <input
                    type="text"
                    required
                    value={bhkType}
                    onChange={(e) => setBhkType(e.target.value)}
                    placeholder="e.g. 1BHK, 2BHK, 3BHK"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Monthly Maintenance ({symbol}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={ruleAmount}
                    onChange={(e) => setRuleAmount(e.target.value)}
                    placeholder="e.g. 1500"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    value={ruleStatus}
                    onChange={(e) =>
                      setRuleStatus(e.target.value as 'active' | 'inactive')
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRuleModalOpen(false)}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRule}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f] disabled:opacity-60"
                  >
                    {savingRule ? 'Saving...' : 'Save Rule'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* View Invoice Modal */}
      {viewBill &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setViewBill(null)}
          >
            <div
              className="animate-pop-in relative w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setViewBill(null)}
                className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-cross-small text-xl leading-none"
                />
              </button>
              <div className="mb-1 flex items-center gap-2">
                <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#0f766e]">
                  {viewBill.billNumber}
                </span>
                <span
                  className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    BILL_STATUS_BADGE[viewBill.status] ??
                    'bg-slate-200 text-slate-700'
                  }`}
                >
                  {viewBill.status}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Unit {viewBill.unit.unitNumber} — {viewBill.billingMonth}
              </h2>
              <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs">
                <div>
                  <div className="text-slate-500">Amount</div>
                  <div className="mt-1 font-bold text-slate-900">
                    {formatMoney(viewBill.amount, symbol)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Paid</div>
                  <div className="mt-1 font-bold text-green-600">
                    {formatMoney(viewBill.paidAmount, symbol)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Balance</div>
                  <div className="mt-1 font-bold text-red-500">
                    {formatMoney(
                      Math.max(
                        0,
                        Number(viewBill.amount) - Number(viewBill.paidAmount),
                      ),
                      symbol,
                    )}
                  </div>
                </div>
              </div>
              {viewBill.items && viewBill.items.length > 0 && (
                <div className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {viewBill.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between px-3 py-2 text-xs"
                    >
                      <span className="text-slate-700">{item.description}</span>
                      <span className="font-semibold text-slate-900">
                        {formatMoney(item.amount, symbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewBill(null)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
