'use client';

import { useQuery } from '@tanstack/react-query';
import { useActiveSociety } from '@/components/common/ActiveSocietyProvider';
import { SkeletonPage } from '@/components/common/Loaders';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ApiError, apiRequest } from '@/lib/api';
import { getStoredUser, getToken } from '@/lib/auth';

interface PlanDetails {
  id: number;
  name: string;
  description?: string | null;
  price?: string | number | null;
  priceYearly?: string | number | null;
  maxUnits?: number | null;
  features?: string | null;
}

interface SubscriptionRow {
  id: number;
  societyId: number;
  status: string;
  billingCycle?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  price?: string | number | null;
  society?: { id: number; name: string; code: string; currencySymbol?: string } | null;
  plan?: PlanDetails | null;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

function formatMoney(value: number | string | null | undefined, symbol = '₹'): string {
  if (value === null || value === undefined || value === '') return '—';
  return `${symbol}${Number(value).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function SocietySubscriptionView() {
  const { activeSocietyId, isSuperAdmin } = useActiveSociety();
  const user = typeof window !== 'undefined' ? getStoredUser() : null;

  const resolvedId =
    !isSuperAdmin && user?.societyId
      ? user.societyId
      : activeSocietyId ??
        (typeof window !== 'undefined'
          ? Number(
              new URLSearchParams(window.location.search).get('id') ??
                new URLSearchParams(window.location.search).get('societyId') ??
                localStorage.getItem('sm_admin_society_id') ??
                0,
            ) || null
          : null);

  const { data: subs = [], isLoading, error } = useQuery<SubscriptionRow[]>({
    queryKey: ['society-subscription', resolvedId],
    queryFn: async () => {
      const token = getToken();
      const headers: Record<string, string> = token
        ? { Authorization: `Bearer ${token}` }
        : {};
      const [subRows, plans] = await Promise.all([
        apiRequest<SubscriptionRow[]>('/subscription-plans/societies', {
          headers,
        }),
        apiRequest<PlanDetails[]>('/subscription-plans', { headers }).catch(
          () => [],
        ),
      ]);
      const planMap = new Map(plans.map((p) => [p.id, p]));
      return subRows.map((s) => {
        const fullPlan = s.plan?.id ? planMap.get(s.plan.id) : undefined;
        return fullPlan
          ? { ...s, plan: { ...fullPlan, ...s.plan } }
          : s;
      });
    },
  });

  if (isLoading) return <SkeletonPage />;

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        {error instanceof ApiError
          ? error.message
          : 'Failed to load subscription plan.'}
      </div>
    );
  }

  const subscription =
    (resolvedId ? subs.find((s) => s.societyId === resolvedId) : undefined) ??
    subs[0] ??
    null;

  const plan = subscription?.plan;
  const societyName = subscription?.society?.name ?? user?.societyName ?? 'Your Society';
  const symbol = subscription?.society?.currencySymbol ?? '₹';
  const features = (plan?.features ?? '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean);
  const fee =
    subscription?.price ??
    (subscription?.billingCycle === 'yearly' ? plan?.priceYearly : plan?.price);
  const durationLabel =
    subscription?.billingCycle === 'yearly'
      ? '12 Months (Annual)'
      : '1 Month (Monthly)';
  const limitLabel = plan?.maxUnits ? `Up to ${plan.maxUnits} Units` : 'Unlimited Units';

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span className="rounded bg-green-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-green-800">
            {isSuperAdmin ? 'Super Admin' : 'Society Admin'}
          </span>
          <span className="text-xs font-semibold text-slate-500">
            {societyName}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My Subscription Plan
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View current subscription plan details, platform limits, and enabled
          features for {societyName}.
        </p>
      </div>

      {!subscription || !plan ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No active subscription plan found for this society.
        </div>
      ) : (
        <div className="mx-auto max-w-4xl">
          <div className="flex min-h-[calc(100vh-12rem)] flex-col justify-between rounded-xl border border-slate-200 border-t-2 border-t-[#0d9488] bg-white p-6 shadow-sm">
            <div>
            {/* Header row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#0f766e]/10 text-[#0f766e]">
                  <i
                    aria-hidden="true"
                    className="fi fi-rr-credit-card text-lg leading-none"
                  />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Current Plan
                  </div>
                  <div className="text-xl font-extrabold text-slate-900">
                    {plan.name}
                  </div>
                </div>
              </div>
              <span className="rounded-md bg-green-100 px-3 py-1 text-xs font-bold capitalize text-green-800">
                {subscription.status}
              </span>
            </div>

            {/* 3 Inner Metric Tiles */}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <SpotlightCard className="p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Current Plan
                </div>
                <div className="mt-1 text-sm font-extrabold text-slate-900">
                  {plan.name}
                </div>
              </SpotlightCard>
              <SpotlightCard className="p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Status
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-sm font-extrabold capitalize text-green-600">
                  <span className="h-2 w-2 rounded-full bg-green-500" />
                  <span>{subscription.status}</span>
                </div>
              </SpotlightCard>
              <SpotlightCard className="p-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Flat / Unit Limit
                </div>
                <div className="mt-1 text-sm font-extrabold text-slate-900">
                  {limitLabel}
                </div>
              </SpotlightCard>
            </div>

            {/* Plan Description */}
            {plan.description && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                {plan.description}
              </div>
            )}

            {/* Contract Details Strip */}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <span>
                Contract Duration:{' '}
                <strong className="text-slate-900">{durationLabel}</strong>
              </span>
              <span>
                Contract Fee:{' '}
                <strong className="text-slate-900">
                  {formatMoney(fee, symbol)}
                </strong>
              </span>
              <span>
                Subscription Start:{' '}
                <strong className="text-slate-900">
                  {formatDate(subscription.startDate)}
                </strong>
              </span>
              <span>
                Valid Until:{' '}
                <strong className="text-slate-900">
                  {formatDate(subscription.endDate)}
                </strong>
              </span>
            </div>

            {/* Features Grid */}
            {features.length > 0 && (
              <div className="mt-5">
                <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Features Included In Your Plan:
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {features.map((feat) => (
                    <div
                      key={feat}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800"
                    >
                      <i
                        aria-hidden="true"
                        className="fi fi-rr-check text-[11px] leading-none text-green-600"
                      />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            </div>

            {/* Footer Info Notice */}
            <div className="mt-5 flex items-start gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500">
              <i
                aria-hidden="true"
                className="fi fi-rr-info mt-0.5 text-xs leading-none"
              />
              <span>
                Subscription plan assignment, renewals, and tier upgrades are
                managed by the Master Administrator. Society Admin is view-only.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
