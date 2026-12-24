import Link from 'next/link';

const FEATURES = [
  {
    title: 'Multi-Tenant Isolation',
    description:
      'Manage multiple housing societies cleanly with strict society-level data separation.',
  },
  {
    title: 'Role-Based Portals',
    description:
      'Dedicated workspaces for Super Admins, Society Admins, Block Chairmen, and Residents.',
  },
  {
    title: 'Billing & Dues Tracking',
    description:
      'Generate maintenance bills, track pending dues, and keep clear payment records.',
  },
  {
    title: 'Notices & Complaints',
    description:
      'Broadcast society announcements and resolve resident maintenance tickets quickly.',
  },
];

const ROLES = [
  { name: 'Super Admin', scope: 'All societies, platform settings & logs' },
  { name: 'Society Admin', scope: 'Buildings, wings, flats, members & billing' },
  { name: 'Block Chairman', scope: 'Assigned block oversight & dues' },
  { name: 'Resident', scope: 'Personal bills, notices, complaints & profile' },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-slate-900"
          >
            SocietyManagement
          </Link>
          <nav className="flex items-center gap-6">
            <a
              href="#features"
              className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
            >
              Features
            </a>
            <Link
              href="/login"
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Sign In
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-20 text-center md:py-28">
          <p className="mb-4 inline-block rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-800">
            Smart Society Operations
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Manage your housing society with clarity and control
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base text-slate-600 md:text-lg">
            One platform for buildings, flats, residents, maintenance billing,
            and community updates — tailored for every role.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="w-full rounded-lg bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 sm:w-auto"
            >
              Sign In to Portal
            </Link>
            <a
              href="#features"
              className="w-full rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 sm:w-auto"
            >
              Explore Features
            </a>
          </div>
        </section>

        <section
          id="features"
          className="border-t border-slate-200 bg-white py-16 md:py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
              Core Capabilities
            </h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-6"
                >
                  <h3 className="text-base font-semibold text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
          <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Built for Every Role
          </h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map((role) => (
              <div
                key={role.name}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <p className="text-sm font-semibold text-teal-800">
                  {role.name}
                </p>
                <p className="mt-1.5 text-sm text-slate-600">{role.scope}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        © 2026 SocietyManagement. All rights reserved.
      </footer>
    </div>
  );
}
