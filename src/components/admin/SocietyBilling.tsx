'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import {
  FILTER_SELECT_CLASS,
  TableFilterBar,
} from '@/components/common/TableControls';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';
import { ROLES } from '@/lib/constants';

interface SocietyOption {
  id: number;
  name: string;
  code: string;
  city: string;
  currencySymbol: string;
}

type MaintenanceMode = 'flat' | 'bhk_type' | 'per_sqft' | 'custom_unit';
type SurchargeType = 'none' | 'fixed' | 'percent';
type PenaltyType = 'fixed' | 'percent';

type ChargeFrequency = 'monthly' | 'yearly' | 'one_time';
type ChargeAppliesTo = 'all' | 'owners_only' | 'tenants_only';

interface ExtraChargeItem {
  name: string;
  amount: number;
  frequency: ChargeFrequency;
  month?: number | null;
  targetPeriod?: string | null;
  appliesTo: ChargeAppliesTo;
  enabled: boolean;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FREQUENCY_LABELS: Record<ChargeFrequency, string> = {
  monthly: 'Monthly',
  yearly: 'Yearly',
  one_time: 'One-Time',
};

const APPLIES_TO_LABELS: Record<ChargeAppliesTo, string> = {
  all: 'All Units',
  owners_only: 'Owners Only',
  tenants_only: 'Tenants Only',
};

interface MaintenanceConfig {
  mode: MaintenanceMode;
  flatOwnerAmount: string | number;
  flatTenantAmount: string | number;
  ratePerSqft: string | number;
  tenantSurchargeType: SurchargeType;
  tenantSurchargeValue: string | number;
  latePenaltyEnabled: boolean;
  latePenaltyType: PenaltyType;
  latePenaltyValue: string | number;
  gracePeriodDays: number;
  extraChargesJson: string | null;
}

interface BhkRule {
  id: number;
  bhkType: string;
  amount: string | number;
  tenantAmount?: string | number | null;
  status: string;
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
  maintenanceConfig?: MaintenanceConfig | null;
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

function parseExtraCharges(raw?: string | null): ExtraChargeItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Partial<ExtraChargeItem> =>
        Boolean(item && typeof item === 'object' && 'name' in item),
      )
      .map((item) => {
        const frequency: ChargeFrequency =
          item.frequency === 'yearly' || item.frequency === 'one_time'
            ? item.frequency
            : 'monthly';
        const appliesTo: ChargeAppliesTo =
          item.appliesTo === 'owners_only' || item.appliesTo === 'tenants_only'
            ? item.appliesTo
            : 'all';
        return {
          name: String(item.name ?? ''),
          amount: Number(item.amount ?? 0),
          frequency,
          month:
            frequency === 'yearly' && item.month ? Number(item.month) : null,
          targetPeriod:
            frequency === 'one_time' && item.targetPeriod
              ? String(item.targetPeriod)
              : null,
          appliesTo,
          enabled: item.enabled !== false,
        };
      });
  } catch {
    return [];
  }
}

function formatChargeSchedule(item: ExtraChargeItem): string {
  if (item.frequency === 'yearly' && item.month && item.month >= 1 && item.month <= 12) {
    return `Yearly · ${MONTH_NAMES[item.month - 1]}`;
  }
  if (item.frequency === 'one_time' && item.targetPeriod) {
    const [year, month] = item.targetPeriod.split('-');
    const monthIndex = Number(month) - 1;
    if (year && monthIndex >= 0 && monthIndex < 12) {
      return `One-Time · ${MONTH_NAMES[monthIndex]} ${year}`;
    }
    return `One-Time · ${item.targetPeriod}`;
  }
  return FREQUENCY_LABELS[item.frequency];
}

const MODE_OPTIONS: {
  value: MaintenanceMode;
  label: string;
  desc: string;
}[] = [
  {
    value: 'flat',
    label: 'Flat Rate',
    desc: 'Same amount for all or Owner vs. Tenant',
  },
  {
    value: 'bhk_type',
    label: 'By BHK Type',
    desc: 'Rates per 1BHK / 2BHK / 3BHK / Shop',
  },
  {
    value: 'per_sqft',
    label: 'By Area (Sq. Ft.)',
    desc: 'Rate × unit square footage',
  },
  {
    value: 'custom_unit',
    label: 'Custom Per Unit',
    desc: 'Uses each unit’s monthly maintenance',
  },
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
  const [billCategoryFilter, setBillCategoryFilter] = useState('');

  // Modals
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [bhkType, setBhkType] = useState('2BHK');
  const [ruleAmount, setRuleAmount] = useState('');
  const [ruleTenantAmount, setRuleTenantAmount] = useState('');
  const [ruleStatus, setRuleStatus] = useState<'active' | 'inactive'>('active');
  const [savingRule, setSavingRule] = useState(false);
  const [viewBill, setViewBill] = useState<BillRow | null>(null);

  // Flexible maintenance config state
  const [cfgMode, setCfgMode] = useState<MaintenanceMode>('bhk_type');
  const [flatOwnerAmount, setFlatOwnerAmount] = useState('0');
  const [flatTenantAmount, setFlatTenantAmount] = useState('0');
  const [ratePerSqft, setRatePerSqft] = useState('0');
  const [tenantSurchargeType, setTenantSurchargeType] =
    useState<SurchargeType>('none');
  const [tenantSurchargeValue, setTenantSurchargeValue] = useState('0');
  const [latePenaltyEnabled, setLatePenaltyEnabled] = useState(false);
  const [latePenaltyType, setLatePenaltyType] = useState<PenaltyType>('fixed');
  const [latePenaltyValue, setLatePenaltyValue] = useState('0');
  const [gracePeriodDays, setGracePeriodDays] = useState('10');
  const [extraCharges, setExtraCharges] = useState<ExtraChargeItem[]>([]);
  const [newChargeName, setNewChargeName] = useState('');
  const [newChargeAmount, setNewChargeAmount] = useState('');
  const [newChargeFrequency, setNewChargeFrequency] =
    useState<ChargeFrequency>('monthly');
  const [newChargeMonth, setNewChargeMonth] = useState('4');
  const [newChargePeriod, setNewChargePeriod] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });
  const [newChargeAppliesTo, setNewChargeAppliesTo] =
    useState<ChargeAppliesTo>('all');
  const [savingConfig, setSavingConfig] = useState(false);

  const syncConfig = useCallback((cfg?: MaintenanceConfig | null) => {
    setCfgMode(cfg?.mode ?? 'bhk_type');
    setFlatOwnerAmount(String(cfg?.flatOwnerAmount ?? 0));
    setFlatTenantAmount(String(cfg?.flatTenantAmount ?? 0));
    setRatePerSqft(String(cfg?.ratePerSqft ?? 0));
    setTenantSurchargeType(cfg?.tenantSurchargeType ?? 'none');
    setTenantSurchargeValue(String(cfg?.tenantSurchargeValue ?? 0));
    setLatePenaltyEnabled(Boolean(cfg?.latePenaltyEnabled));
    setLatePenaltyType(cfg?.latePenaltyType ?? 'fixed');
    setLatePenaltyValue(String(cfg?.latePenaltyValue ?? 0));
    setGracePeriodDays(String(cfg?.gracePeriodDays ?? 10));
    setExtraCharges(parseExtraCharges(cfg?.extraChargesJson));
  }, []);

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
      syncConfig(res.maintenanceConfig);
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
  }, [syncConfig]);

  useEffect(() => {
    let active = true;
    const token = getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};
    const user = getStoredUser();
    const isSuper = user?.role === ROLES.SUPER_ADMIN;
    const params = new URLSearchParams(window.location.search);
    const preferredId = isSuper
      ? (params.get('id') ??
        params.get('societyId') ??
        localStorage.getItem('sm_admin_society_id') ??
        '')
      : user?.societyId
        ? String(user.societyId)
        : '';
    const query = preferredId ? `?societyId=${preferredId}` : '';

    apiRequest<BillingSummary>(`/billing/summary${query}`, { headers })
      .then((res) => {
        if (!active) return;
        setData(res);
        syncConfig(res.maintenanceConfig);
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
  }, [syncConfig]);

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
      if (billCategoryFilter && (b.category ?? 'maintenance') !== billCategoryFilter)
        return false;
      if (!q) return true;
      return (
        b.billNumber.toLowerCase().includes(q) ||
        b.unit.unitNumber.toLowerCase().includes(q) ||
        b.billingMonth.toLowerCase().includes(q)
      );
    });
  }, [
    data?.bills,
    billSearch,
    billStatusFilter,
    billMonthFilter,
    billCategoryFilter,
  ]);

  const hasBillFilters = Boolean(
    billSearch.trim() ||
      billStatusFilter ||
      billMonthFilter ||
      billCategoryFilter,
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
          tenantAmount: ruleTenantAmount.trim()
            ? Number(ruleTenantAmount)
            : null,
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

  async function handleSaveConfig() {
    if (!societyId) return;
    setSavingConfig(true);
    setError(null);
    setFlash(null);
    try {
      const token = getToken();
      await apiRequest('/billing/maintenance-config', {
        method: 'PUT',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: JSON.stringify({
          societyId: Number(societyId),
          mode: cfgMode,
          flatOwnerAmount: Number(flatOwnerAmount || 0),
          flatTenantAmount: Number(flatTenantAmount || 0),
          ratePerSqft: Number(ratePerSqft || 0),
          tenantSurchargeType,
          tenantSurchargeValue: Number(tenantSurchargeValue || 0),
          latePenaltyEnabled,
          latePenaltyType,
          latePenaltyValue: Number(latePenaltyValue || 0),
          gracePeriodDays: Number(gracePeriodDays || 0),
          extraChargesJson: extraCharges.length
            ? JSON.stringify(extraCharges)
            : null,
        }),
      });
      setFlash('Maintenance configuration saved successfully.');
      await loadSummary(societyId);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to save maintenance configuration.',
      );
    } finally {
      setSavingConfig(false);
    }
  }

  function handleAddExtraCharge() {
    const name = newChargeName.trim();
    const amount = Number(newChargeAmount);
    if (!name || Number.isNaN(amount) || amount < 0) return;
    setExtraCharges((prev) => [
      ...prev,
      {
        name,
        amount,
        frequency: newChargeFrequency,
        month:
          newChargeFrequency === 'yearly' ? Number(newChargeMonth) || 1 : null,
        targetPeriod:
          newChargeFrequency === 'one_time' ? newChargePeriod || null : null,
        appliesTo: newChargeAppliesTo,
        enabled: true,
      },
    ]);
    setNewChargeName('');
    setNewChargeAmount('');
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

  if (loading && !data) {
    return <SkeletonPage />;
  }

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
            href={societyId ? `/admin/billing/${societyId}` : '/admin/billing'}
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

      {/* SELECT SOCIETY Card — Super Admin only */}
      {getStoredUser()?.role === ROLES.SUPER_ADMIN && (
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
      )}

      {/* 4 KPI Cards (PHP screenshot parity) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard className="flex items-start justify-between p-5">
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
        </SpotlightCard>

        <SpotlightCard className="flex items-start justify-between p-5">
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
        </SpotlightCard>

        <SpotlightCard className="flex items-start justify-between p-5">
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
        </SpotlightCard>

        <SpotlightCard className="flex items-start justify-between p-5">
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
        </SpotlightCard>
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
              Choose how monthly maintenance is calculated, configure optional
              late penalties and extra CHS line items.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cfgMode === 'bhk_type' && (
              <button
                type="button"
                disabled={!societyId}
                onClick={() => {
                  setBhkType('2BHK');
                  setRuleAmount('');
                  setRuleTenantAmount('');
                  setRuleStatus('active');
                  setRuleModalOpen(true);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-plus text-[10px] leading-none"
                />
                <span>Add BHK Rate</span>
              </button>
            )}
            <button
              type="button"
              disabled={!societyId || savingConfig}
              onClick={() => void handleSaveConfig()}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f] disabled:opacity-50"
            >
              <i
                aria-hidden="true"
                className="fi fi-rr-disk text-[11px] leading-none"
              />
              <span>{savingConfig ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-5 p-5">
          {/* Calculation Mode Selector */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Calculation Mode
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MODE_OPTIONS.map((opt) => {
                const active = cfgMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCfgMode(opt.value)}
                    className={`rounded-lg border p-3 text-left transition ${
                      active
                        ? 'border-[#0f766e] bg-[#0f766e]/10 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{opt.label}</span>
                      {active && (
                        <span className="h-2 w-2 rounded-full bg-[#0f766e]" />
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode-Specific Inputs */}
          {cfgMode === 'flat' && (
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Owner Monthly Amount ({symbol})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={flatOwnerAmount}
                  onChange={(e) => setFlatOwnerAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tenant Monthly Amount ({symbol})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={flatTenantAmount}
                  onChange={(e) => setFlatTenantAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Set equal to Owner amount for same maintenance for all.
                </p>
              </div>
            </div>
          )}

          {cfgMode === 'per_sqft' && (
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Rate per Sq. Ft. ({symbol})
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={ratePerSqft}
                  onChange={(e) => setRatePerSqft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tenant / Non-Occupancy Surcharge
                </label>
                <select
                  value={tenantSurchargeType}
                  onChange={(e) =>
                    setTenantSurchargeType(e.target.value as SurchargeType)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                >
                  <option value="none">None</option>
                  <option value="fixed">Fixed Amount ({symbol})</option>
                  <option value="percent">Percentage (%)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Surcharge Value
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={tenantSurchargeType === 'none'}
                  value={tenantSurchargeValue}
                  onChange={(e) => setTenantSurchargeValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>
          )}

          {cfgMode === 'custom_unit' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Each flat’s individual <strong className="text-slate-900">monthlyMaintenance</strong> value configured under Units will be used when generating future bills.
            </div>
          )}

          {cfgMode === 'bhk_type' && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">BHK Type</th>
                    <th className="px-4 py-2.5">Owner Rate</th>
                    <th className="px-4 py-2.5">Tenant Rate</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-5 text-center text-slate-500"
                      >
                        Loading maintenance configuration...
                      </td>
                    </tr>
                  ) : !data?.bhkRules.length ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-5 text-center text-slate-500"
                      >
                        No BHK maintenance rules configured for this society
                        yet.
                      </td>
                    </tr>
                  ) : (
                    data.bhkRules.map((rule) => (
                      <tr key={rule.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {rule.bhkType}
                        </td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">
                          {formatMoney(rule.amount, symbol)}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700">
                          {rule.tenantAmount != null
                            ? formatMoney(rule.tenantAmount, symbol)
                            : 'Same as Owner'}
                        </td>
                        <td className="px-4 py-2.5">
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
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setBhkType(rule.bhkType);
                              setRuleAmount(String(rule.amount));
                              setRuleTenantAmount(
                                rule.tenantAmount != null
                                  ? String(rule.tenantAmount)
                                  : '',
                              );
                              setRuleStatus(
                                rule.status === 'inactive'
                                  ? 'inactive'
                                  : 'active',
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
          )}

          {/* Optional Late Payment Penalty & Extra CHS Line Items */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Late Payment Penalty */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Late Payment Penalty
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Optional penalty applied after due date + grace period.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={latePenaltyEnabled}
                    onChange={(e) => setLatePenaltyEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#0f766e]"
                  />
                  <span>Enable</span>
                </label>
              </div>
              {latePenaltyEnabled && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Type
                    </label>
                    <select
                      value={latePenaltyType}
                      onChange={(e) =>
                        setLatePenaltyType(e.target.value as PenaltyType)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      <option value="fixed">Fixed ({symbol})</option>
                      <option value="percent">Percent (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Value
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={latePenaltyValue}
                      onChange={(e) => setLatePenaltyValue(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Grace Days
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={gracePeriodDays}
                      onChange={(e) => setGracePeriodDays(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Additional Charges */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="text-xs font-bold text-slate-900">
                Additional Charges
              </div>
              <p className="text-[11px] text-slate-500">
                Optional monthly, yearly (e.g., Sinking Fund, Pooja), or
                one-time event contributions.
              </p>
              <div className="mt-3 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newChargeName}
                    onChange={(e) => setNewChargeName(e.target.value)}
                    placeholder="Charge name (e.g. Sinking Fund)"
                    className="min-w-[140px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newChargeAmount}
                    onChange={(e) => setNewChargeAmount(e.target.value)}
                    placeholder={`Amount (${symbol})`}
                    className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Charge frequency"
                    value={newChargeFrequency}
                    onChange={(e) =>
                      setNewChargeFrequency(e.target.value as ChargeFrequency)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="one_time">One-Time</option>
                  </select>

                  {newChargeFrequency === 'yearly' && (
                    <select
                      aria-label="Yearly billing month"
                      value={newChargeMonth}
                      onChange={(e) => setNewChargeMonth(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    >
                      {MONTH_NAMES.map((m, idx) => (
                        <option key={m} value={idx + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  )}

                  {newChargeFrequency === 'one_time' && (
                    <input
                      type="month"
                      aria-label="Target month and year"
                      value={newChargePeriod}
                      onChange={(e) => setNewChargePeriod(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  )}

                  <select
                    aria-label="Applies to"
                    value={newChargeAppliesTo}
                    onChange={(e) =>
                      setNewChargeAppliesTo(e.target.value as ChargeAppliesTo)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="all">All Units</option>
                    <option value="owners_only">Owners Only</option>
                    <option value="tenants_only">Tenants Only</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleAddExtraCharge}
                    className="ml-auto rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d655f]"
                  >
                    Add
                  </button>
                </div>
              </div>
              {extraCharges.length > 0 && (
                <div className="mt-3 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
                  {extraCharges.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <label className="flex flex-wrap items-center gap-2 text-slate-800">
                        <input
                          type="checkbox"
                          checked={item.enabled}
                          onChange={() =>
                            setExtraCharges((prev) =>
                              prev.map((c, i) =>
                                i === idx ? { ...c, enabled: !c.enabled } : c,
                              ),
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#0f766e]"
                        />
                        <span
                          className={
                            item.enabled
                              ? 'font-medium'
                              : 'text-slate-400 line-through'
                          }
                        >
                          {item.name}
                        </span>
                        <span className="rounded-full bg-[#0f766e]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0f766e]">
                          {formatChargeSchedule(item)}
                        </span>
                        {item.appliesTo !== 'all' && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {APPLIES_TO_LABELS[item.appliesTo]}
                          </span>
                        )}
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {formatMoney(item.amount, symbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExtraCharges((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-red-500 hover:text-red-700"
                          aria-label={`Remove ${item.name}`}
                        >
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-trash text-[11px] leading-none"
                          />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
          <i aria-hidden="true" className="fi fi-rr-info text-xs leading-none" />
          <span>
            These rules apply only to future maintenance bills. Existing
            invoices will not change when updated.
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
                    Owner Monthly Maintenance ({symbol}) *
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
                    Tenant Monthly Maintenance ({symbol}){' '}
                    <span className="font-normal text-slate-400">
                      (optional)
                    </span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={ruleTenantAmount}
                    onChange={(e) => setRuleTenantAmount(e.target.value)}
                    placeholder="Leave blank if same as Owner"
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
              <div className="mt-5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const token = getToken();
                      const base =
                        process.env.NEXT_PUBLIC_API_URL ??
                        'http://localhost:4000/api/v1';
                      const res = await fetch(
                        `${base}/billing/bills/${viewBill.id}/print`,
                        {
                          headers: token
                            ? { Authorization: `Bearer ${token}` }
                            : {},
                        },
                      );
                      if (!res.ok) throw new Error('Failed to generate bill.');
                      const html = await res.text();
                      const win = window.open('', '_blank');
                      if (win) {
                        win.document.open();
                        win.document.write(html);
                        win.document.close();
                      }
                    } catch {
                      window.print();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-print text-xs leading-none"
                  />
                  <span>Print Bill</span>
                </button>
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
