import Link from 'next/link';

export const instant = false;

const KPI_CARDS = [
  {
    label: 'Total Blocks',
    value: '—',
    sub: 'Buildings & towers',
    icon: 'fi-rr-home',
    iconBg: 'bg-teal-50 text-[#0f766e]',
  },
  {
    label: 'Total Flats / Units',
    value: '—',
    sub: 'Across all wings & floors',
    icon: 'fi-rr-grid',
    iconBg: 'bg-indigo-50 text-indigo-600',
  },
  {
    label: 'Active Members',
    value: '—',
    sub: 'Owners & tenants',
    icon: 'fi-rr-users',
    iconBg: 'bg-emerald-50 text-emerald-600',
  },
  {
    label: 'Pending Dues',
    value: '—',
    sub: 'Outstanding maintenance',
    icon: 'fi-rr-receipt',
    iconBg: 'bg-amber-50 text-amber-600',
  },
];

export default function SocietyDashboardPage() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="rounded bg-[#0f766e]/10 px-2.5 py-1 text-[0.7rem] font-extrabold tracking-[0.5px] text-[#0f766e]">
            SOCIETY ADMIN PORTAL
          </span>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
            Society Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage blocks, wings, flats, members, and society operations.
          </p>
        </div>

        <Link
          href="/society/buildings"
          className="inline-flex w-fit items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
        >
          <i aria-hidden="true" className="fi fi-rr-plus text-xs leading-none" />
          <span>Manage Blocks</span>
        </Link>
      </div>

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
              <p className="mt-1.5 text-xs font-medium text-slate-500">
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
    </div>
  );
}
