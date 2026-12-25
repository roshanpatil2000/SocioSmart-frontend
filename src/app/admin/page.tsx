import Link from 'next/link';

// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

const KPI_CARDS = [
  {
    label: 'Total Societies',
    value: '—',
    sub: 'Registered tenant communities',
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
    label: 'Active Subscriptions',
    value: '—',
    sub: 'Active SaaS plans',
    icon: 'fi-rr-credit-card',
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

export default function AdminDashboardPage() {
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

      {/* SaaS Global KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_CARDS.map((card) => (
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

      {/* Quick Navigation Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-building text-base leading-none text-[#0f766e]"
              />
              <span>Customer Societies Portfolio</span>
            </div>
            <Link
              href="/admin/societies"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="p-5 text-sm text-slate-500">
            Create and manage customer housing societies from the Societies
            module.
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <i
                aria-hidden="true"
                className="fi fi-rr-phone-call text-base leading-none text-[#0f766e]"
              />
              <span>Demo Inquiries</span>
            </div>
            <Link
              href="/admin/demo-requests"
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>
          <div className="p-5 text-sm text-slate-500">
            Review incoming demo leads, update statuses, and record follow-up
            notes.
          </div>
        </div>
      </div>
    </div>
  );
}
