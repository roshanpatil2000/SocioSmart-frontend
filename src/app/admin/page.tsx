// Client-side auth guard in AdminLayout defers rendering this segment until session check finishes.
export const instant = false;

const KPI_CARDS = [
  { label: 'Total Societies', value: '—', icon: 'fi-rr-building', color: 'text-[#0f766e] bg-[#f0fdfa]' },
  { label: 'Active Users', value: '—', icon: 'fi-rr-users', color: 'text-violet-700 bg-violet-50' },
  { label: 'Demo Requests', value: '—', icon: 'fi-rr-envelope', color: 'text-amber-700 bg-amber-50' },
  { label: 'Audit Events', value: '—', icon: 'fi-rr-document', color: 'text-slate-700 bg-slate-100' },
];

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Super Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Overview of societies, users, demo inquiries, and platform activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_CARDS.map((card) => (
          <div
            key={card.label}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {card.value}
              </p>
            </div>
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-lg ${card.color}`}
            >
              <i aria-hidden="true" className={`fi ${card.icon} text-lg leading-none`} />
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <h2 className="text-base font-bold text-slate-900">
          Platform Modules
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Live metrics and management tables will appear here as backend modules
          are connected (Societies, Users, Demo Requests, and Audit Logs).
        </p>
      </div>
    </div>
  );
}
