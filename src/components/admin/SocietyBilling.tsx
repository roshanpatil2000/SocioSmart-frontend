'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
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
  return `${symbol} ${Number(value ?? 0).toLocaleString('en-IN', {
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

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [bhkType, setBhkType] = useState('2BHK');
  const [ruleAmount, setRuleAmount] = useState('');
  const [ruleStatus, setRuleStatus] = useState<'active' | 'inactive'>('active');
  const [savingRule, setSavingRule] = useState(false);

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

  const symbol = data?.selectedSociety?.currencySymbol ?? '₹';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Society Billing
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Multi-tenant society billing ledger, real-time collections, dues
            aging, and expense reconciliations.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <select
            aria-label="Select society"
            value={societyId}
            disabled={loading || !data?.societies.length}
            onChange={(e) => {
              const next = e.target.value;
              setSocietyId(next);
              void loadSummary(next);
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-[#0f766e] focus:outline-none"
          >
            {(data?.societies ?? []).map((soc) => (
              <option key={soc.id} value={soc.id}>
                {soc.name} ({soc.code})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!societyId}
            onClick={() => {
              setBhkType('2BHK');
              setRuleAmount('');
              setRuleStatus('active');
              setRuleModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-[#0f766e] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-plus text-xs leading-none"
            />
            <span>Add BHK Rule</span>
          </button>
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

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-green-500 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total Collection
          </div>
          <div className="mt-1 text-xl font-extrabold text-green-600">
            {formatMoney(data?.kpis.totalCollection ?? 0, symbol)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-sky-500 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Total Billed
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900">
            {formatMoney(data?.kpis.totalBilled ?? 0, symbol)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Pending Dues
          </div>
          <div className="mt-1 text-xl font-extrabold text-amber-500">
            {formatMoney(data?.kpis.totalPending ?? 0, symbol)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-red-500 bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Expenses
          </div>
          <div className="mt-1 text-xl font-extrabold text-red-500">
            {formatMoney(data?.kpis.totalExpenses ?? 0, symbol)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-[#0d9488] bg-white p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            Net Balance
          </div>
          <div className="mt-1 text-xl font-extrabold text-[#0f766e]">
            {formatMoney(data?.kpis.currentBalance ?? 0, symbol)}
          </div>
        </div>
      </div>

      {/* BHK Maintenance Rules */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-900">
          BHK Maintenance Rules
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">BHK Type</th>
                <th className="px-4 py-3">Monthly Maintenance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    Loading rules...
                  </td>
                </tr>
              ) : !data?.bhkRules.length ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                    No BHK maintenance rules configured for this society yet.
                  </td>
                </tr>
              ) : (
                data.bhkRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {rule.bhkType}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0f766e]">
                      {formatMoney(rule.amount, symbol)}
                    </td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3 text-right">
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
      </div>

      {/* Bills / Invoices */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <span className="text-sm font-bold text-slate-900">
            Society Invoices ({data?.bills.length ?? 0})
          </span>
        </div>
        <div className="max-h-[50vh] overflow-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Bill Number</th>
                <th className="px-4 py-3">Flat / Unit</th>
                <th className="px-4 py-3">Billing Month</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!data?.bills.length ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No invoices generated for this society yet.
                  </td>
                </tr>
              ) : (
                data.bills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {bill.billNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {bill.unit.unitNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {bill.billingMonth}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {formatMoney(bill.amount, symbol)}
                    </td>
                    <td className="px-4 py-3 text-green-600">
                      {formatMoney(bill.paidAmount, symbol)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payments / Receipts */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-3.5 text-sm font-bold text-slate-900">
          Recent Payment Receipts ({data?.payments.length ?? 0})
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
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No payment receipts recorded for this society yet.
                  </td>
                </tr>
              ) : (
                data.payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(p.paidAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {p.unit.unitNumber}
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
                    <td className="px-4 py-3 text-right font-semibold text-green-600">
                      {formatMoney(p.amount, symbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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
    </div>
  );
}
