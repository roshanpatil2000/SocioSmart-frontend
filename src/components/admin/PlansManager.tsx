'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { TableSearchInput } from '@/components/common/TableControls';
import { ApiError, apiRequest } from '@/lib/api';
import { getToken } from '@/lib/auth';

type TabKey = 'plans' | 'societies' | 'history';

interface PlanSociety {
  id: number;
  name: string;
  code: string;
  status: string;
}

interface PlanRow {
  id: number;
  name: string;
  code: string;
  description: string | null;
  price: string | number;
  priceYearly: string | number;
  offerLabel: string | null;
  offerPriceMonthly: string | number | null;
  offerPriceYearly: string | number | null;
  offerStartsAt: string | null;
  offerEndsAt: string | null;
  isOfferActive?: boolean;
  billingCycle: 'monthly' | 'yearly';
  maxUnits: number | null;
  maxBuildings: number | null;
  features: string | null;
  status: 'active' | 'inactive';
  isEnabled: boolean;
  societies?: PlanSociety[];
  _count?: { societies: number; subscriptions: number };
}

interface SocietySubscriptionRow {
  id: number;
  name: string;
  code: string;
  city: string;
  state: string;
  status: string;
  subscriptionId: number | null;
  plan: { id: number; name: string; code: string; price?: string | number; priceYearly?: string | number } | null;
  startDate: string | null;
  endDate: string | null;
  billingCycle: string | null;
  durationMonths: number | null;
  price: string | number | null;
  daysLeft: number | null;
  subscriptionStatus: 'active' | 'expiring_soon' | 'expired' | 'none';
}

interface SubscriptionHistoryRow {
  id: number;
  society: { id: number; name: string; code: string };
  previousPlan: { id: number; name: string; code: string } | null;
  newPlan: { id: number; name: string; code: string };
  previousStartDate: string | null;
  previousEndDate: string | null;
  newStartDate: string;
  newEndDate: string;
  durationMonths: number;
  priceApplied: string | number;
  billingCycle: string;
  changeType: string;
  performedBy: { id: number; name: string; email: string } | null;
  notes: string | null;
  createdAt: string;
}

const SUB_STATUS_BADGE: Record<
  SocietySubscriptionRow['subscriptionStatus'],
  { label: string; className: string }
> = {
  active: { label: 'Active', className: 'bg-green-100 text-green-800' },
  expiring_soon: {
    label: 'Expiring Soon',
    className: 'bg-amber-100 text-amber-800',
  },
  expired: { label: 'Expired', className: 'bg-red-100 text-red-700' },
  none: { label: 'No Subscription', className: 'bg-slate-200 text-slate-700' },
};

const CHANGE_TYPE_BADGE: Record<string, string> = {
  initial: 'bg-slate-200 text-slate-700',
  upgrade: 'bg-green-100 text-green-800',
  downgrade: 'bg-amber-100 text-amber-800',
  renewal: 'bg-blue-100 text-blue-800',
  duration_adjustment: 'bg-purple-100 text-purple-800',
};

function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function parseFeatures(raw: string | null): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((v) => String(v).trim()).filter(Boolean);
      }
    } catch {
      // Fallback to line/comma split
    }
  }
  const sep = trimmed.includes('\n') ? '\n' : ',';
  return trimmed
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatINR(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  return `₹ ${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function getDiscountPercent(
  regular: string | number | null | undefined,
  offer: string | number | null | undefined,
): number | null {
  const reg = Number(regular ?? 0);
  const off = offer === null || offer === undefined || offer === '' ? null : Number(offer);
  if (off === null || reg <= 0 || off >= reg || off < 0) return null;
  return Math.round(((reg - off) / reg) * 100);
}

function toDateInput(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addMonthsIso(startIso: string, months: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return todayIso();
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function PlansManager() {
  const [activeTab, setActiveTab] = useState<TabKey>('plans');

  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [societies, setSocieties] = useState<SocietySubscriptionRow[]>([]);
  const [history, setHistory] = useState<SubscriptionHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const [societySearch, setSocietySearch] = useState('');

  // Plan View / Edit / Toggle / Assigned Societies modals
  const [viewPlan, setViewPlan] = useState<PlanRow | null>(null);
  const [viewSocietiesPlan, setViewSocietiesPlan] = useState<PlanRow | null>(null);
  const [editPlanOpen, setEditPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanRow | null>(null);
  const [togglePlanTarget, setTogglePlanTarget] = useState<PlanRow | null>(null);
  const [toggling, setToggling] = useState(false);

  // Plan form state
  const [planName, setPlanName] = useState('');
  const [planCode, setPlanCode] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planPriceMonthly, setPlanPriceMonthly] = useState('0');
  const [planPriceYearly, setPlanPriceYearly] = useState('0');
  const [planOfferLabel, setPlanOfferLabel] = useState('');
  const [planOfferMonthly, setPlanOfferMonthly] = useState('');
  const [planOfferYearly, setPlanOfferYearly] = useState('');
  const [planOfferStart, setPlanOfferStart] = useState('');
  const [planOfferEnd, setPlanOfferEnd] = useState('');
  const [planMaxUnits, setPlanMaxUnits] = useState('');
  const [planMaxBuildings, setPlanMaxBuildings] = useState('');
  const [planFeatures, setPlanFeatures] = useState('');
  const [planFormError, setPlanFormError] = useState<string | null>(null);
  const [planSubmitting, setPlanSubmitting] = useState(false);

  // Manage Society Subscription modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [msSocietyId, setMsSocietyId] = useState<string>('');
  const [msPlanId, setMsPlanId] = useState<string>('');
  const [msDuration, setMsDuration] = useState<number>(12);
  const [msStartDate, setMsStartDate] = useState<string>(todayIso());
  const [msEndDate, setMsEndDate] = useState<string>(addMonthsIso(todayIso(), 12));
  const [msPrice, setMsPrice] = useState<string>('0');
  const [msNotes, setMsNotes] = useState<string>('');
  const [msError, setMsError] = useState<string | null>(null);
  const [msSubmitting, setMsSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = getAuthHeaders();
      const [planRows, societyRows, historyRows] = await Promise.all([
        apiRequest<PlanRow[]>('/subscription-plans', { headers }),
        apiRequest<SocietySubscriptionRow[]>('/subscription-plans/societies', {
          headers,
        }),
        apiRequest<SubscriptionHistoryRow[]>('/subscription-plans/history', {
          headers,
        }),
      ]);
      setPlans(planRows);
      setSocieties(societyRows);
      setHistory(historyRows);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Failed to load subscription plans data.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();

    Promise.all([
      apiRequest<PlanRow[]>('/subscription-plans', { headers }),
      apiRequest<SocietySubscriptionRow[]>('/subscription-plans/societies', {
        headers,
      }),
      apiRequest<SubscriptionHistoryRow[]>('/subscription-plans/history', {
        headers,
      }),
    ])
      .then(([planRows, societyRows, historyRows]) => {
        if (!active) return;
        setPlans(planRows);
        setSocieties(societyRows);
        setHistory(historyRows);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Failed to load subscription plans data.',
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

  const filteredSocieties = useMemo(() => {
    const q = societySearch.trim().toLowerCase();
    if (!q) return societies;
    return societies.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.plan?.name ?? '').toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q),
    );
  }, [societies, societySearch]);

  function openCreatePlanModal() {
    setEditingPlan(null);
    setPlanFormError(null);
    setPlanName('');
    setPlanCode('');
    setPlanDesc('');
    setPlanPriceMonthly('0');
    setPlanPriceYearly('0');
    setPlanOfferLabel('');
    setPlanOfferMonthly('');
    setPlanOfferYearly('');
    setPlanOfferStart('');
    setPlanOfferEnd('');
    setPlanMaxUnits('');
    setPlanMaxBuildings('');
    setPlanFeatures('');
    setEditPlanOpen(true);
  }

  function openEditPlanModal(plan: PlanRow) {
    setEditingPlan(plan);
    setPlanFormError(null);
    setPlanName(plan.name);
    setPlanCode(plan.code);
    setPlanDesc(plan.description ?? '');
    setPlanPriceMonthly(String(plan.price ?? 0));
    setPlanPriceYearly(String(plan.priceYearly ?? 0));
    setPlanOfferLabel(plan.offerLabel ?? '');
    setPlanOfferMonthly(
      plan.offerPriceMonthly !== null && plan.offerPriceMonthly !== undefined
        ? String(plan.offerPriceMonthly)
        : '',
    );
    setPlanOfferYearly(
      plan.offerPriceYearly !== null && plan.offerPriceYearly !== undefined
        ? String(plan.offerPriceYearly)
        : '',
    );
    setPlanOfferStart(toDateInput(plan.offerStartsAt));
    setPlanOfferEnd(toDateInput(plan.offerEndsAt));
    setPlanMaxUnits(plan.maxUnits ? String(plan.maxUnits) : '');
    setPlanMaxBuildings(plan.maxBuildings ? String(plan.maxBuildings) : '');
    setPlanFeatures(parseFeatures(plan.features).join('\n'));
    setEditPlanOpen(true);
  }

  async function handlePlanSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPlanFormError(null);
    if (!planName.trim() || (!editingPlan && !planCode.trim())) {
      setPlanFormError('Plan name and code are required.');
      return;
    }

    setPlanSubmitting(true);
    try {
      const normalizedFeatures = planFeatures
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join('\n');

      const payload: Record<string, unknown> = {
        name: planName.trim(),
        description: planDesc.trim() || null,
        price: Number(planPriceMonthly) || 0,
        priceYearly: Number(planPriceYearly) || 0,
        offerLabel: planOfferLabel.trim() || null,
        offerPriceMonthly:
          planOfferMonthly.trim() !== '' ? Number(planOfferMonthly) : null,
        offerPriceYearly:
          planOfferYearly.trim() !== '' ? Number(planOfferYearly) : null,
        offerStartsAt: planOfferStart
          ? `${planOfferStart}T00:00:00.000Z`
          : null,
        offerEndsAt: planOfferEnd ? `${planOfferEnd}T23:59:59.999Z` : null,
        maxUnits: planMaxUnits ? Number(planMaxUnits) : null,
        maxBuildings: planMaxBuildings ? Number(planMaxBuildings) : null,
        features: normalizedFeatures || null,
      };

      if (editingPlan) {
        await apiRequest(`/subscription-plans/${editingPlan.id}`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setFlash(`Plan "${planName.trim()}" updated successfully.`);
      } else {
        payload.code = planCode.trim().toUpperCase();
        await apiRequest('/subscription-plans', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        });
        setFlash(`Plan "${planName.trim()}" created successfully.`);
      }

      setEditPlanOpen(false);
      await loadAll();
    } catch (err) {
      setPlanFormError(
        err instanceof ApiError ? err.message : 'Failed to save plan.',
      );
    } finally {
      setPlanSubmitting(false);
    }
  }

  async function confirmTogglePlan() {
    if (!togglePlanTarget) return;
    setToggling(true);
    setError(null);
    try {
      const nextEnabled = !togglePlanTarget.isEnabled;
      await apiRequest(`/subscription-plans/${togglePlanTarget.id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isEnabled: nextEnabled }),
      });
      setFlash(
        nextEnabled
          ? `Plan "${togglePlanTarget.name}" is now ENABLED for internal use.`
          : `Plan "${togglePlanTarget.name}" is now DISABLED for internal use. Existing assignments remain active.`,
      );
      setTogglePlanTarget(null);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to update plan status.',
      );
    } finally {
      setToggling(false);
    }
  }

  function computeSuggestedPrice(plan: PlanRow | undefined, months: number): string {
    if (!plan) return '0';
    const hasMonthlyOffer =
      plan.isOfferActive &&
      plan.offerPriceMonthly !== null &&
      Number(plan.offerPriceMonthly) < Number(plan.price);
    const hasYearlyOffer =
      plan.isOfferActive &&
      plan.offerPriceYearly !== null &&
      Number(plan.offerPriceYearly) < Number(plan.priceYearly);
    const monthly = hasMonthlyOffer
      ? Number(plan.offerPriceMonthly)
      : Number(plan.price ?? 0);
    const yearly = hasYearlyOffer
      ? Number(plan.offerPriceYearly)
      : Number(plan.priceYearly ?? 0);
    if (months === 12) return String(yearly > 0 ? yearly : monthly * 12);
    if (months === 1) return String(monthly);
    return String(monthly * months);
  }

  function openManageSubscriptionModal(
    society?: SocietySubscriptionRow,
    preselectedPlan?: PlanRow,
  ) {
    const enabledPlans = plans.filter((p) => p.isEnabled);
    const defaultPlan =
      (preselectedPlan && preselectedPlan.isEnabled ? preselectedPlan : undefined) ??
      (society?.plan ? enabledPlans.find((p) => p.id === society.plan?.id) : undefined) ??
      enabledPlans[0];
    const start = society?.startDate ? society.startDate.slice(0, 10) : todayIso();
    const duration = society?.durationMonths ?? 12;

    setMsSocietyId(society ? String(society.id) : societies[0] ? String(societies[0].id) : '');
    setMsPlanId(defaultPlan ? String(defaultPlan.id) : '');
    setMsDuration(duration);
    setMsStartDate(start);
    setMsEndDate(addMonthsIso(start, duration));
    setMsPrice(computeSuggestedPrice(defaultPlan, duration));
    setMsNotes('');
    setMsError(null);
    setAssignModalOpen(true);
  }

  function handleMsPlanChange(planIdStr: string) {
    setMsPlanId(planIdStr);
    const plan = plans.find((p) => String(p.id) === planIdStr);
    setMsPrice(computeSuggestedPrice(plan, msDuration));
  }

  function handleMsDurationChange(months: number) {
    const safeMonths = Math.min(Math.max(months || 1, 1), 120);
    setMsDuration(safeMonths);
    setMsEndDate(addMonthsIso(msStartDate, safeMonths));
    const plan = plans.find((p) => String(p.id) === msPlanId);
    setMsPrice(computeSuggestedPrice(plan, safeMonths));
  }

  function handleMsStartDateChange(nextStart: string) {
    setMsStartDate(nextStart);
    setMsEndDate(addMonthsIso(nextStart, msDuration));
  }

  async function handleAssignSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsError(null);
    if (!msSocietyId || !msPlanId) {
      setMsError('Please select both a society and an enabled plan.');
      return;
    }

    setMsSubmitting(true);
    try {
      await apiRequest('/subscription-plans/societies/assign', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          societyId: Number(msSocietyId),
          planId: Number(msPlanId),
          durationMonths: msDuration,
          startDate: msStartDate,
          endDate: msEndDate,
          price: Number(msPrice) || 0,
          notes: msNotes.trim() || undefined,
        }),
      });
      setFlash('Society subscription updated and logged to history.');
      setAssignModalOpen(false);
      await loadAll();
    } catch (err) {
      setMsError(
        err instanceof ApiError
          ? err.message
          : 'Failed to update society subscription.',
      );
    } finally {
      setMsSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            SaaS Pricing &amp; Society Subscriptions
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure platform plan definitions, manage society subscription
            assignments, upgrades, custom durations, and audit history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeTab === 'plans' && (
            <button
              type="button"
              onClick={openCreatePlanModal}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <i
                aria-hidden="true"
                className="fi fi-rr-plus text-xs leading-none"
              />
              <span>Add Plan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openManageSubscriptionModal()}
            disabled={societies.length === 0}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#0d655f] disabled:opacity-50"
          >
            <i
              aria-hidden="true"
              className="fi fi-rr-user-add text-xs leading-none"
            />
            <span>Manage Subscription</span>
          </button>
        </div>
      </div>

      {/* Flash & Error */}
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

      {/* Navigation Tabs Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            {
              key: 'plans',
              label: 'Subscription Plans',
              icon: 'fi-rr-briefcase',
              count: plans.length,
            },
            {
              key: 'societies',
              label: 'Society Subscriptions',
              icon: 'fi-rr-users',
              count: societies.length,
            },
            {
              key: 'history',
              label: 'Subscription History',
              icon: 'fi-rr-time-past',
              count: history.length,
            },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-[#0f766e] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <i
                aria-hidden="true"
                className={`fi ${tab.icon} text-xs leading-none`}
              />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SUBSCRIPTION PLANS */}
      {activeTab === 'plans' &&
        (loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading subscription plans...
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No subscription plans configured yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => {
              const featuresList = parseFeatures(plan.features);
              const isEnabled = plan.isEnabled !== false;
              const yearlyDisplay = Number(plan.priceYearly ?? 0);
              const anyOfferActive = plans.some((p) => Boolean(p.isOfferActive));

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col overflow-hidden rounded-xl border border-slate-200 border-t-4 bg-white shadow-sm transition ${
                    isEnabled ? 'border-t-[#0f766e]' : 'border-t-slate-400 opacity-90'
                  }`}
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
                    <h2 className="text-lg font-bold text-slate-900">
                      {plan.name}
                    </h2>
                    <span
                      className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
                        isEnabled
                          ? 'bg-green-100 text-green-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isEnabled ? 'ENABLED' : 'DISABLED'}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="flex-1 space-y-4 p-5">
                    {(() => {
                      const hasMonthlyOffer =
                        Boolean(plan.isOfferActive) &&
                        plan.offerPriceMonthly !== null &&
                        Number(plan.offerPriceMonthly) < Number(plan.price);
                      const hasYearlyOffer =
                        Boolean(plan.isOfferActive) &&
                        plan.offerPriceYearly !== null &&
                        Number(plan.offerPriceYearly) < yearlyDisplay;
                      const monthlyPct = hasMonthlyOffer
                        ? getDiscountPercent(plan.price, plan.offerPriceMonthly)
                        : null;
                      const yearlyPct = hasYearlyOffer
                        ? getDiscountPercent(yearlyDisplay, plan.offerPriceYearly)
                        : null;
                      const badgePct = monthlyPct ?? yearlyPct;

                      return (
                        <div>
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                              {formatINR(
                                hasMonthlyOffer
                                  ? plan.offerPriceMonthly
                                  : plan.price,
                              )}
                            </span>
                            {hasMonthlyOffer && (
                              <span className="text-sm font-normal text-slate-500 line-through">
                                {formatINR(plan.price)}
                              </span>
                            )}
                            <span className="text-sm text-slate-500">/ month</span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <span>or</span>
                            <strong className="text-slate-800">
                              {formatINR(
                                hasYearlyOffer
                                  ? plan.offerPriceYearly
                                  : yearlyDisplay,
                              )}
                            </strong>
                            {hasYearlyOffer && (
                              <span className="text-slate-500 line-through">
                                {formatINR(yearlyDisplay)}
                              </span>
                            )}
                            <span>/ year</span>
                          </div>
                          {anyOfferActive && (
                            <div className="mt-2.5 flex min-h-[28px] items-center justify-between gap-2">
                              {plan.isOfferActive ? (
                                <>
                                  <span className="inline-flex items-center rounded-md border border-transparent bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                                    {plan.offerLabel || 'Special Offer'}
                                    {badgePct !== null ? ` · ${badgePct}% OFF` : ''}
                                  </span>
                                  {plan.offerEndsAt && (
                                    <span className="whitespace-nowrap text-[11px] text-slate-500">
                                      Till {formatDate(plan.offerEndsAt)}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-500">
                                  Standard Pricing
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      <strong className="text-slate-900">Flexible Terms:</strong>{' '}
                      1, 3, 5, 6, 12, or custom contract months supported per
                      society.
                    </div>

                    {plan.description && (
                      <p className="text-xs leading-relaxed text-slate-600">
                        {plan.description}
                      </p>
                    )}

                    <div>
                      <div className="mb-2 text-xs font-bold text-slate-800">
                        Features &amp; Platform Limits:
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-600">
                        <li className="flex items-start gap-2 font-semibold text-slate-800">
                          <i
                            aria-hidden="true"
                            className="fi fi-rr-users mt-0.5 text-[11px] leading-none text-[#0f766e]"
                          />
                          <span>
                            Capacity:{' '}
                            {plan.maxUnits
                              ? `Up to ${plan.maxUnits} Units`
                              : 'Unlimited Units'}
                          </span>
                        </li>
                        {featuresList.map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <i
                              aria-hidden="true"
                              className={`fi fi-rr-check mt-0.5 text-[11px] leading-none ${
                                isEnabled ? 'text-green-600' : 'text-slate-400'
                              }`}
                            />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="space-y-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-medium text-slate-500">Status:</span>
                      <span
                        className={`rounded-full border border-transparent px-2 py-0.5 font-bold ${
                          isEnabled
                            ? 'bg-green-100 text-green-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isEnabled ? 'ENABLED' : 'DISABLED'}
                      </span>
                      <span className="text-slate-500">
                        &bull;{' '}
                        {isEnabled
                          ? 'Available Internally'
                          : 'Disabled for New Assignments'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewPlan(plan)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-info text-[11px] leading-none"
                        />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPlanModal(plan)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <i
                          aria-hidden="true"
                          className="fi fi-rr-edit text-[11px] leading-none"
                        />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTogglePlanTarget(plan)}
                        className={`rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold transition hover:bg-slate-50 ${
                          isEnabled ? 'text-red-600' : 'text-green-600'
                        }`}
                      >
                        {isEnabled ? 'Disable' : 'Enable'}
                      </button>
                    </div>

                    {/* Active Assigned Societies Box (PHP parity) */}
                    {(() => {
                      const assignedCount =
                        plan._count?.societies ??
                        plan.societies?.length ??
                        societies.filter((s) => s.plan?.id === plan.id).length;
                      return (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                              Active Assigned Societies:
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              {assignedCount}{' '}
                              {assignedCount === 1 ? 'Society' : 'Societies'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewSocietiesPlan(plan)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                              <i
                                aria-hidden="true"
                                className="fi fi-rr-users text-[10px] leading-none"
                              />
                              <span>View ({assignedCount})</span>
                            </button>
                            <button
                              type="button"
                              disabled={!isEnabled || societies.length === 0}
                              onClick={() =>
                                openManageSubscriptionModal(undefined, plan)
                              }
                              className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Assign
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {/* TAB 2: SOCIETY SUBSCRIPTIONS */}
      {activeTab === 'societies' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Society Subscription Directory
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Manage each society&apos;s assigned tier, renewal dates,
                customized contract durations, and pricing terms.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <TableSearchInput
                value={societySearch}
                onChange={setSocietySearch}
                placeholder="Search society, plan, code..."
              />
              <button
                type="button"
                onClick={() => openManageSubscriptionModal()}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
              >
                <i
                  aria-hidden="true"
                  className="fi fi-rr-plus text-[10px] leading-none"
                />
                <span>New Assignment</span>
              </button>
            </div>
          </div>

          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Society</th>
                  <th className="px-4 py-3">Current Plan</th>
                  <th className="px-4 py-3">Contract Price</th>
                  <th className="px-4 py-3">Duration Term</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th className="px-4 py-3">Expiry Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Loading society subscriptions...
                    </td>
                  </tr>
                ) : filteredSocieties.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No societies found.
                    </td>
                  </tr>
                ) : (
                  filteredSocieties.map((soc) => {
                    const badge = SUB_STATUS_BADGE[soc.subscriptionStatus];
                    return (
                      <tr key={soc.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {soc.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {soc.code} &bull; {soc.city}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {soc.plan ? (
                            <span className="rounded-full border border-transparent bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                              {soc.plan.name}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {soc.price !== null ? formatINR(soc.price) : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {soc.durationMonths
                            ? `${soc.durationMonths} mo (${soc.billingCycle})`
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {formatDate(soc.startDate)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div>{formatDate(soc.endDate)}</div>
                          {soc.daysLeft !== null && (
                            <div className="text-[11px] text-slate-500">
                              {soc.daysLeft < 0
                                ? `${Math.abs(soc.daysLeft)} days ago`
                                : `${soc.daysLeft} days left`}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full border border-transparent px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openManageSubscriptionModal(soc)}
                            className="rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
                          >
                            Manage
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
      )}

      {/* TAB 3: SUBSCRIPTION HISTORY */}
      {activeTab === 'history' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Auditable Subscription History Log
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Permanent, immutable audit trail of plan assignments, tier
                upgrades, downgrades, and custom duration adjustments.
              </p>
            </div>
            <span className="w-fit rounded-full border border-transparent bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
              {history.length} Total Records Logged
            </span>
          </div>

          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Society</th>
                  <th className="px-4 py-3">Plan Transition</th>
                  <th className="px-4 py-3">Contract Term</th>
                  <th className="px-4 py-3">Price Applied</th>
                  <th className="px-4 py-3">Change Type</th>
                  <th className="px-4 py-3">Admin</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Loading subscription history...
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No subscription history records recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDateTime(h.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {h.society.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {h.society.code}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="text-slate-500">
                          {h.previousPlan?.name ?? 'None'}
                        </span>
                        {' → '}
                        <span className="font-semibold text-[#0f766e]">
                          {h.newPlan.name}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        <div>{h.durationMonths} mo</div>
                        <div className="text-[11px] text-slate-500">
                          {formatDate(h.newStartDate)} – {formatDate(h.newEndDate)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {formatINR(h.priceApplied)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            CHANGE_TYPE_BADGE[h.changeType] ??
                            'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {h.changeType.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {h.performedBy?.name ?? 'System'}
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-xs text-slate-500">
                        {h.notes || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW PLAN MODAL */}
      {viewPlan &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setViewPlan(null)}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="rounded bg-[#0f766e]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#0f766e]">
                      {viewPlan.code}
                    </span>
                    <span
                      className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-bold ${
                        viewPlan.isEnabled
                          ? 'bg-green-100 text-green-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {viewPlan.isEnabled ? 'ENABLED' : 'DISABLED'}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {viewPlan.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setViewPlan(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                >
                  <i className="fi fi-rr-cross-small text-xl leading-none" />
                </button>
              </div>
              <div className="space-y-4 px-6 py-5 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <div className="text-xs text-slate-500">Monthly Price</div>
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-lg font-bold text-slate-900">
                        {formatINR(
                          viewPlan.isOfferActive &&
                            viewPlan.offerPriceMonthly !== null &&
                            Number(viewPlan.offerPriceMonthly) <
                              Number(viewPlan.price)
                            ? viewPlan.offerPriceMonthly
                            : viewPlan.price,
                        )}
                      </span>
                      {viewPlan.isOfferActive &&
                        viewPlan.offerPriceMonthly !== null &&
                        Number(viewPlan.offerPriceMonthly) <
                          Number(viewPlan.price) && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatINR(viewPlan.price)}
                          </span>
                        )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Yearly Price</div>
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-lg font-bold text-[#0f766e]">
                        {formatINR(
                          viewPlan.isOfferActive &&
                            viewPlan.offerPriceYearly !== null &&
                            Number(viewPlan.offerPriceYearly) <
                              Number(viewPlan.priceYearly)
                            ? viewPlan.offerPriceYearly
                            : viewPlan.priceYearly,
                        )}
                      </span>
                      {viewPlan.isOfferActive &&
                        viewPlan.offerPriceYearly !== null &&
                        Number(viewPlan.offerPriceYearly) <
                          Number(viewPlan.priceYearly) && (
                          <span className="text-xs text-slate-400 line-through">
                            {formatINR(viewPlan.priceYearly)}
                          </span>
                        )}
                    </div>
                  </div>
                  {viewPlan.isOfferActive && (
                    <div className="col-span-2 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 text-xs">
                      <span className="rounded-full border border-transparent bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                        {viewPlan.offerLabel || 'Special Offer'}
                      </span>
                      {viewPlan.offerEndsAt && (
                        <span className="text-slate-500">
                          Valid till {formatDate(viewPlan.offerEndsAt)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {viewPlan.description && (
                  <p className="text-xs text-slate-600">
                    {viewPlan.description}
                  </p>
                )}
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Assigned Societies ({viewPlan.societies?.length ?? 0})
                  </div>
                  {viewPlan.societies && viewPlan.societies.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {viewPlan.societies.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                        >
                          {s.name} ({s.code})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">
                      No societies assigned to this plan yet.
                    </div>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Features
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600">
                    <li>
                      Capacity:{' '}
                      {viewPlan.maxUnits
                        ? `Up to ${viewPlan.maxUnits} Units`
                        : 'Unlimited Units'}
                    </li>
                    {parseFeatures(viewPlan.features).map((f, i) => (
                      <li key={i}>• {f}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="flex justify-end border-t border-slate-200 px-6 py-3.5">
                <button
                  type="button"
                  onClick={() => setViewPlan(null)}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* EDIT / CREATE PLAN MODAL */}
      {editPlanOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setEditPlanOpen(false)}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  {editingPlan ? `Edit ${editingPlan.name}` : 'Add Subscription Plan'}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditPlanOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <i className="fi fi-rr-cross-small text-xl leading-none" />
                </button>
              </div>

              <form onSubmit={handlePlanSubmit} className="mt-4 space-y-3.5">
                {planFormError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {planFormError}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Plan Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={planName}
                      onChange={(e) => setPlanName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Code *
                    </label>
                    <input
                      type="text"
                      required={!editingPlan}
                      disabled={Boolean(editingPlan)}
                      maxLength={40}
                      value={planCode}
                      onChange={(e) => setPlanCode(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Monthly Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={planPriceMonthly}
                      onChange={(e) => setPlanPriceMonthly(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Yearly Price (₹) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={planPriceYearly}
                      onChange={(e) => setPlanPriceYearly(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Max Units
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={planMaxUnits}
                      onChange={(e) => setPlanMaxUnits(e.target.value)}
                      placeholder="Leave blank for unlimited"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Max Blocks
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={planMaxBuildings}
                      onChange={(e) => setPlanMaxBuildings(e.target.value)}
                      placeholder="Leave blank for unlimited"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={planDesc}
                    onChange={(e) => setPlanDesc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Features (one per line)
                  </label>
                  <textarea
                    rows={4}
                    value={planFeatures}
                    onChange={(e) => setPlanFeatures(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                {/* Promotional Offer Section */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Promotional Offer (Optional)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        e.g. Black Friday Sale, Festive Season Offer
                      </div>
                    </div>
                    {(planOfferLabel ||
                      planOfferMonthly ||
                      planOfferYearly ||
                      planOfferStart ||
                      planOfferEnd) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPlanOfferLabel('');
                          setPlanOfferMonthly('');
                          setPlanOfferYearly('');
                          setPlanOfferStart('');
                          setPlanOfferEnd('');
                        }}
                        className="text-xs font-semibold text-red-600 hover:underline"
                      >
                        Clear Offer
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Offer Label
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={planOfferLabel}
                      onChange={(e) => setPlanOfferLabel(e.target.value)}
                      placeholder="e.g. Black Friday Sale"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Offer Monthly Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={planOfferMonthly}
                        onChange={(e) => setPlanOfferMonthly(e.target.value)}
                        placeholder="Optional discounted price"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Offer Yearly Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={planOfferYearly}
                        onChange={(e) => setPlanOfferYearly(e.target.value)}
                        placeholder="Optional discounted price"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Offer Start Date
                      </label>
                      <input
                        type="date"
                        value={planOfferStart}
                        onChange={(e) => setPlanOfferStart(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Offer End Date
                      </label>
                      <input
                        type="date"
                        value={planOfferEnd}
                        onChange={(e) => setPlanOfferEnd(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditPlanOpen(false)}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={planSubmitting}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {planSubmitting
                      ? 'Saving...'
                      : editingPlan
                        ? 'Save Changes'
                        : 'Create Plan'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ENABLE / DISABLE CONFIRMATION MODAL */}
      {togglePlanTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setTogglePlanTarget(null)}
          >
            <div
              className="animate-pop-in w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-lg font-bold text-slate-900">
                {togglePlanTarget.isEnabled
                  ? 'Disable Plan for Internal Use'
                  : 'Enable Plan for Internal Use'}
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                {togglePlanTarget.isEnabled
                  ? `Disable "${togglePlanTarget.name}" for internal use? New internal assignments will not be allowed. Existing societies already using this plan will remain unchanged.`
                  : `Enable "${togglePlanTarget.name}" for internal use? It will become available for new society assignments.`}
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTogglePlanTarget(null)}
                  className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => void confirmTogglePlan()}
                  className={`rounded-md px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                    togglePlanTarget.isEnabled
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-green-600 hover:bg-green-700'
                  }`}
                >
                  {toggling
                    ? 'Updating...'
                    : togglePlanTarget.isEnabled
                      ? 'Disable Plan'
                      : 'Enable Plan'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* MANAGE SOCIETY SUBSCRIPTION MODAL */}
      {assignModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setAssignModalOpen(false)}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-lg font-bold text-slate-900">
                  Manage Society Subscription
                </h3>
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close modal"
                >
                  <i className="fi fi-rr-cross-small text-xl leading-none" />
                </button>
              </div>

              <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
                {msError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {msError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Select Society *
                  </label>
                  <select
                    required
                    value={msSocietyId}
                    onChange={(e) => setMsSocietyId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  >
                    <option value="">Choose a society...</option>
                    {societies.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    Select Plan Tier *
                  </div>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {plans.map((p) => {
                      const selected = msPlanId === String(p.id);
                      return (
                        <label
                          key={p.id}
                          className={`flex flex-col rounded-xl border p-3 text-xs transition ${
                            !p.isEnabled
                              ? 'cursor-not-allowed border-slate-200 bg-slate-50 opacity-50'
                              : selected
                                ? 'cursor-pointer border-[#0f766e] bg-[#0f766e]/5'
                                : 'cursor-pointer border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="radio"
                              name="ms_plan_id"
                              value={p.id}
                              disabled={!p.isEnabled}
                              checked={selected}
                              onChange={(e) => handleMsPlanChange(e.target.value)}
                              className="mt-0.5"
                            />
                            <div>
                              <div className="font-bold text-slate-900">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {p.isOfferActive &&
                                p.offerPriceMonthly !== null &&
                                Number(p.offerPriceMonthly) < Number(p.price) ? (
                                  <span>
                                    <strong className="text-[#0f766e]">
                                      {formatINR(p.offerPriceMonthly)}
                                    </strong>{' '}
                                    <span className="line-through">
                                      {formatINR(p.price)}
                                    </span>{' '}
                                    / mo
                                  </span>
                                ) : (
                                  <span>{formatINR(p.price)} / mo</span>
                                )}
                              </div>
                              {p.isOfferActive && (
                                <div className="mt-1 inline-block rounded-full border border-transparent bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  {p.offerLabel || 'Offer'}
                                </div>
                              )}
                              {!p.isEnabled && (
                                <div className="mt-0.5 text-[10px] font-semibold text-red-600">
                                  DISABLED
                                </div>
                              )}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Duration (Months) *
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      required
                      value={msDuration}
                      onChange={(e) =>
                        handleMsDurationChange(Number(e.target.value))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={msStartDate}
                      onChange={(e) => handleMsStartDateChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      End Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={msEndDate}
                      onChange={(e) => setMsEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Contract Price (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={msPrice}
                    onChange={(e) => setMsPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={msNotes}
                    onChange={(e) => setMsNotes(e.target.value)}
                    placeholder="Reason for assignment, upgrade, discount, or renewal..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#0f766e] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(false)}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={msSubmitting}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f] disabled:opacity-50"
                  >
                    {msSubmitting ? 'Saving...' : 'Save Subscription'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* VIEW ASSIGNED SOCIETIES MODAL */}
      {viewSocietiesPlan &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
            onClick={() => setViewSocietiesPlan(null)}
          >
            <div
              className="animate-pop-in relative max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Assigned Societies — {viewSocietiesPlan.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Societies currently assigned to this subscription tier.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewSocietiesPlan(null)}
                  aria-label="Close modal"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                >
                  <i className="fi fi-rr-cross-small text-xl leading-none" />
                </button>
              </div>
              <div className="px-6 py-5">
                {(() => {
                  const list =
                    viewSocietiesPlan.societies ??
                    societies
                      .filter((s) => s.plan?.id === viewSocietiesPlan.id)
                      .map((s) => ({
                        id: s.id,
                        name: s.name,
                        code: s.code,
                        status: s.status,
                      }));
                  if (list.length === 0) {
                    return (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                        No societies are currently assigned to{' '}
                        <strong>{viewSocietiesPlan.name}</strong>.
                      </div>
                    );
                  }
                  return (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50">
                      {list.map((soc) => (
                        <div
                          key={soc.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {soc.name}
                            </div>
                            <div className="font-mono text-xs text-slate-500">
                              {soc.code}
                            </div>
                          </div>
                          <span
                            className={`rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                              soc.status === 'active'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {soc.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-3.5">
                {viewSocietiesPlan.isEnabled && societies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const plan = viewSocietiesPlan;
                      setViewSocietiesPlan(null);
                      openManageSubscriptionModal(undefined, plan);
                    }}
                    className="rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d655f]"
                  >
                    Assign Society
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewSocietiesPlan(null)}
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
