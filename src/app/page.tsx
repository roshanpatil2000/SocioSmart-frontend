import Link from 'next/link';
import { FaqAccordion } from '@/components/landing/FaqAccordion';

const PROBLEM_ITEMS = [
  'Manual paper visitor registers that get misplaced or illegible.',
  'Chasing residents for maintenance cheques and delayed reconciliations.',
  'Lost service requests and complaints buried in chaotic chat groups.',
  'No centralized tenant directory or emergency contact records.',
  'Tedious calculation of late fees and utility dues.',
];

const SOLUTION_ITEMS = [
  'Dedicated Block Leadership with Chairman delegation and oversight.',
  'Automated monthly maintenance billing with instant digital receipts.',
  'Direct helpdesk ticket tracking with priority assignment & SLA tracking.',
  'Verified resident directory with privacy controls.',
  'Complete financial transparency with income, expense and ledger reports.',
];

const CORE_FEATURES = [
  {
    title: 'Smart Maintenance Invoicing',
    text: 'Automated monthly billing, custom charges, water meter calculations, fine rules, and instant digital receipt generation.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    title: 'Block Leadership & Oversight',
    text: 'Empower elected Block Chairmen with localized views of flats, occupancy, collections, and service tickets in their assigned block.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
      </svg>
    ),
  },
  {
    title: 'Helpdesk & Service Tickets',
    text: 'Residents raise complaints with urgency categories. Committee assigns plumbers or electricians and tracks resolution.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
  },
  {
    title: 'Facility & Amenity Booking',
    text: 'Clubhouse, tennis court, party hall, and swimming pool scheduling with slot controls that prevent double bookings.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
      </svg>
    ),
  },
  {
    title: 'Digital Notice Board & Alerts',
    text: 'Broadcast AGM notices, water shutdown alerts, and festive updates directly to resident portals with priority tags.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    title: 'Multi-Society White-Label Ready',
    text: 'Multi-tenant architecture allowing property managers and builders to manage multiple societies with isolated data.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    number: '1',
    title: 'Structure Society',
    desc: 'Map blocks, wings, floors, unit configurations, and maintenance rate cards.',
  },
  {
    number: '2',
    title: 'Invite Residents & Chairmen',
    desc: 'Send credentials to flat owners and assign leadership oversight to Block Chairmen.',
  },
  {
    number: '3',
    title: 'Run Operations',
    desc: 'Collect dues, reconcile payments, and resolve complaints effortlessly with complete auditing.',
  },
];

const PRICING_PLANS = [
  {
    name: 'Starter Community',
    description:
      'Perfect for small residential buildings and standalone apartments.',
    priceMonthly: '₹ 1,999.00',
    priceYearly: '₹ 19,990.00',
    featured: false,
    features: [
      'Up to 60 Units',
      'Maintenance Billing',
      'Visitor Gatekeeper',
      'Resident Directory',
      'Notice Board',
      'Mobile Web Access',
    ],
  },
  {
    name: 'Professional Society',
    description:
      'Ideal for mid-sized gated communities and multi-wing housing societies.',
    priceMonthly: '₹ 4,999.00',
    priceYearly: '₹ 49,990.00',
    featured: true,
    features: [
      'Up to 200 Units',
      'Automated Maintenance Invoicing',
      'Security Desk QR Passes',
      'Complaints Tracking',
      'Facility Booking',
      'White-label Portal Branding',
      'Financial Accounting Reports',
      'Priority Support',
    ],
  },
  {
    name: 'Enterprise Township',
    description:
      'Designed for mega townships, high-rise luxury towers and property managers.',
    priceMonthly: '₹ 9,999.00',
    priceYearly: '₹ 99,990.00',
    featured: false,
    features: [
      'Unlimited Units & Towers',
      'Multi-Gate Security Gatekeeper',
      'Automated Payment Reconciliations',
      'Audit Trail & Activity Logs',
      'Custom White-Label Branding',
      'Dedicated Account Manager',
      'Custom Domain Setup',
    ],
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#f4f5f7] text-[#1e293b]">
      {/* 1. Navigation Header */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur md:px-7">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0f766e] text-[1.05rem] font-bold text-white">
            S
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-[1.15rem] font-extrabold tracking-tight text-slate-900">
              SocioSmart
            </span>
            <span className="hidden text-[0.64rem] font-bold uppercase tracking-[0.6px] text-slate-500 sm:inline">
              Society ERP
            </span>
          </div>
        </Link>

        <ul className="hidden items-center gap-6 lg:flex">
          <li>
            <a
              href="#features"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              Features
            </a>
          </li>
          <li>
            <a
              href="#solutions"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              Solutions
            </a>
          </li>
          <li>
            <a
              href="#roles"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              Portals
            </a>
          </li>
          <li>
            <a
              href="#pricing"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              Pricing
            </a>
          </li>
          <li>
            <a
              href="#faq"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              FAQ
            </a>
          </li>
          <li>
            <a
              href="#contact"
              className="text-[0.88rem] font-medium text-slate-600 transition hover:text-[#0f766e]"
            >
              Contact
            </a>
          </li>
        </ul>

        <div className="flex items-center gap-2.5">
          <Link
            href="/login"
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
          >
            Sign In
          </Link>
          <a
            href="#pricing"
            className="rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0d655f] sm:text-sm"
          >
            Request Demo
          </a>
        </div>
      </header>

      {/* 1. HERO SECTION */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-white to-[#f4f6f8] px-5 pb-[60px] pt-[70px] text-center">
        <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-3.5 py-1 text-[0.78rem] font-semibold text-[#0f766e]">
          Multi-Society Management Platform
        </div>
        <h1 className="mx-auto mb-4 max-w-[820px] text-3xl font-extrabold leading-[1.18] tracking-tight text-slate-900 sm:text-4xl md:text-[2.8rem]">
          Run Your Society <span className="text-[#0f766e]">Smarter.</span>
        </h1>
        <p className="mx-auto mb-7 max-w-[660px] text-[0.95rem] leading-[1.55] text-slate-600 md:text-[1.05rem]">
          One powerful platform for billing, maintenance collections,
          complaints, communication, and community management. Built for modern
          housing societies, apartments, and residential communities.
        </p>

        <div className="mb-12 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#pricing"
            className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
          >
            <span>Request a Demo</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </a>
          <Link
            href="/login"
            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Explore Live Demo Roles
          </Link>
        </div>

        {/* SaaS Dashboard Mockup Preview */}
        <div className="mx-auto w-full max-w-[1000px] rounded-xl border border-slate-300 bg-white p-2.5 shadow-[0_10px_25px_-5px_rgba(0,0,0,0.08)]">
          <div className="mb-1.5 flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <div className="h-[9px] w-[9px] shrink-0 rounded-full bg-red-500" />
            <div className="h-[9px] w-[9px] shrink-0 rounded-full bg-amber-500" />
            <div className="h-[9px] w-[9px] shrink-0 rounded-full bg-emerald-500" />
            <div className="ml-1 flex-1 truncate rounded border border-slate-200 bg-white px-2.5 py-0.5 text-left text-[0.72rem] text-slate-500">
              https://app.acme.com/society/dashboard • Acme Residency Portal
            </div>
          </div>
          <div className="rounded-md border border-slate-200 bg-white p-[22px] text-left">
            <div className="mb-[18px] flex flex-col justify-between gap-2 border-b border-slate-200 pb-3.5 sm:flex-row sm:items-center">
              <div>
                <div className="text-[0.72rem] font-bold uppercase text-[#0f766e]">
                  Live Dashboard Preview
                </div>
                <h2 className="mt-0.5 text-[1.2rem] font-bold text-slate-900">
                  Shree Radhe Residency CHS
                </h2>
              </div>
              <span className="inline-flex w-fit items-center rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                Active Society ID: SRR-MUM
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
                <div className="text-[0.7rem] font-semibold uppercase text-slate-500">
                  Total Units
                </div>
                <div className="mt-0.5 text-[1.3rem] font-extrabold text-slate-900">
                  120 Flats
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
                <div className="text-[0.7rem] font-semibold uppercase text-slate-500">
                  Maintenance Collection
                </div>
                <div className="mt-0.5 text-[1.3rem] font-extrabold text-[#15803d]">
                  ₹ 4,32,000
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
                <div className="text-[0.7rem] font-semibold uppercase text-slate-500">
                  Visitors Inside
                </div>
                <div className="mt-0.5 text-[1.3rem] font-extrabold text-[#0f766e]">
                  14 Active
                </div>
              </div>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3">
                <div className="text-[0.7rem] font-semibold uppercase text-slate-500">
                  Open Tickets
                </div>
                <div className="mt-0.5 text-[1.3rem] font-extrabold text-[#b45309]">
                  2 In Progress
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2 & 3. PROBLEM & SOLUTION */}
      <section id="solutions" className="mx-auto max-w-[1140px] px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Why SocioSmart
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Say Goodbye to Society Management Headaches
          </h2>
          <p className="text-[0.92rem] leading-[1.55] text-slate-500">
            Traditional management relies on paper logbooks, endless WhatsApp
            complaints, and lost payment receipts. SocioSmart transforms chaos
            into automated harmony.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-red-600 bg-white p-[26px] shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="mb-3.5 flex items-center gap-2 text-[1.15rem] font-bold text-[#b91c1c]">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              The Outdated Way
            </div>
            <ul className="flex flex-col gap-3 text-[0.88rem] text-slate-600">
              {PROBLEM_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-red-500"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-green-600 bg-white p-[26px] shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <div className="mb-3.5 flex items-center gap-2 text-[1.15rem] font-bold text-[#15803d]">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              The SocioSmart Standard
            </div>
            <ul className="flex flex-col gap-3 text-[0.88rem] text-slate-600">
              {SOLUTION_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-green-600"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 4. CORE FEATURES */}
      <section id="features" className="mx-auto max-w-[1140px] px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Comprehensive Suite
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Everything Your Community Needs
          </h2>
          <p className="text-[0.92rem] leading-[1.55] text-slate-500">
            Reliable, practical tools built exclusively for residential
            communities and housing societies.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-slate-200 bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)]"
            >
              <div className="mb-4 flex h-[42px] w-[42px] items-center justify-center rounded-md border border-[#99f6e4] bg-[#f0fdfa] text-[#0f766e]">
                {feature.icon}
              </div>
              <h3 className="mb-2 text-base font-bold text-slate-900">
                {feature.title}
              </h3>
              <p className="text-[0.84rem] leading-[1.5] text-slate-500">
                {feature.text}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. HOW IT WORKS */}
      <section className="mx-auto my-4 max-w-[1140px] rounded-xl border border-slate-200 bg-white px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Simple 3-Step Setup
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Up and Running in Less Than 48 Hours
          </h2>
          <p className="text-[0.92rem] leading-[1.55] text-slate-500">
            Smooth onboarding maps your blocks, units, and residents with zero
            operational disruption.
          </p>
        </div>

        <div className="grid gap-6 text-center md:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="p-[18px]">
              <div className="mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-full bg-[#0f766e] text-[1.15rem] font-bold text-white">
                {step.number}
              </div>
              <h3 className="mb-1.5 text-[1.05rem] font-bold text-slate-900">
                {step.title}
              </h3>
              <p className="text-[0.84rem] leading-[1.5] text-slate-500">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 6, 7, 8. ROLE-BASED PORTALS SHOWCASE */}
      <section id="roles" className="mx-auto max-w-[1140px] px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Dedicated Experiences
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Built Specially for Every Role
          </h2>
          <p className="text-[0.92rem] leading-[1.55] text-slate-500">
            Tailored interfaces designed for committee administrators, block
            chairmen, and resident members.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#0f766e] bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <span className="mb-2.5 inline-block rounded-full bg-[#f0fdfa] px-2.5 py-0.5 text-xs font-semibold text-[#0f766e]">
              For Society Admins
            </span>
            <h3 className="mb-2 text-base font-bold text-slate-900">
              Committee Command Center
            </h3>
            <p className="text-[0.84rem] leading-[1.5] text-slate-500">
              Complete visibility into society collections, outstanding dues,
              accounting ledgers, and resident management.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#6d28d9] bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <span className="mb-2.5 inline-block rounded-full bg-[#f5f3ff] px-2.5 py-0.5 text-xs font-semibold text-[#6d28d9]">
              For Block Chairmen
            </span>
            <h3 className="mb-2 text-base font-bold text-slate-900">
              Block Leadership Portal
            </h3>
            <p className="text-[0.84rem] leading-[1.5] text-slate-500">
              Localized dashboard showing units, occupancy, collection status,
              and resident service tickets for their assigned block.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 border-t-[3px] border-t-[#15803d] bg-white px-5 py-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
            <span className="mb-2.5 inline-block rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-[#15803d]">
              For Residents &amp; Owners
            </span>
            <h3 className="mb-2 text-base font-bold text-slate-900">
              Resident Self-Service
            </h3>
            <p className="text-[0.84rem] leading-[1.5] text-slate-500">
              View dues, pay maintenance instantly, download official receipts,
              raise service tickets, and read society notices.
            </p>
          </div>
        </div>
      </section>

      {/* 15. PRICING PLANS */}
      <section id="pricing" className="mx-auto max-w-[1140px] px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Transparent Pricing
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Plans Scaled to Your Society&apos;s Size
          </h2>
          <p className="text-[0.92rem] leading-[1.55] text-slate-500">
            Choose the plan that matches your community unit capacity. Clear and
            predictable pricing.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-xl bg-white px-[22px] py-7 ${
                plan.featured
                  ? 'border-2 border-[#0f766e] shadow-[0_6px_20px_-3px_rgba(15,118,110,0.15)]'
                  : 'border border-slate-200 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
              }`}
            >
              {plan.featured && (
                <div className="absolute -top-[11px] left-1/2 -translate-x-1/2 rounded-full bg-[#0f766e] px-3 py-0.5 text-[0.68rem] font-bold uppercase tracking-[0.8px] text-white">
                  Recommended
                </div>
              )}
              <h3 className="mb-1 text-[1.25rem] font-bold text-slate-900">
                {plan.name}
              </h3>
              <p className="mb-[18px] text-[0.82rem] text-slate-500">
                {plan.description}
              </p>

              <div className="mb-5">
                <span className="text-[2.1rem] font-extrabold text-slate-900">
                  {plan.priceMonthly}
                </span>
                <span className="text-[0.85rem] text-slate-500"> / month</span>
                <div className="mt-1 text-[0.76rem] font-semibold text-[#15803d]">
                  Annual rate: {plan.priceYearly}/yr
                </div>
              </div>

              <ul className="mb-[26px] flex flex-1 flex-col gap-2">
                {plan.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-center gap-2 text-[0.84rem] text-slate-700"
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className="shrink-0 text-[#15803d]"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <Link
                href="/login"
                className={`w-full rounded-md px-4 py-2.5 text-center text-sm font-semibold transition ${
                  plan.featured
                    ? 'bg-[#0f766e] text-white hover:bg-[#0d655f]'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Choose {plan.name}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* 16. FAQ SECTION */}
      <section id="faq" className="mx-auto max-w-[1140px] px-5 py-16">
        <div className="mx-auto mb-10 max-w-[650px] text-center">
          <span className="mb-2 inline-block text-[0.72rem] font-bold uppercase tracking-[0.8px] text-[#0f766e]">
            Frequently Asked Questions
          </span>
          <h2 className="mb-2.5 text-[1.6rem] font-extrabold tracking-tight text-slate-900 md:text-[1.85rem]">
            Everything You Need to Know
          </h2>
        </div>

        <FaqAccordion />
      </section>

      {/* 19. FOOTER */}
      <footer
        id="contact"
        className="border-t border-[#1f2937] bg-[#141b25] px-5 pb-6 pt-12 text-slate-200"
      >
        <div className="mx-auto mb-8 grid max-w-[1140px] gap-8 lg:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0f766e] text-[1.05rem] font-bold text-white">
                S
              </div>
              <span className="text-[1.15rem] font-extrabold tracking-tight text-white">
                SocioSmart
              </span>
            </div>
            <p className="max-w-[300px] text-[0.84rem] leading-[1.55] text-slate-400">
              Smart Society Management. Simple. Secure. Connected. The modern
              operating platform for residential buildings, apartments, and
              gated societies.
            </p>
          </div>
          <div>
            <h4 className="mb-3 text-[0.86rem] font-bold text-white">
              Solutions
            </h4>
            <ul className="flex flex-col gap-1.5 text-[0.82rem] text-slate-400">
              <li>
                <a href="#features" className="hover:text-white">
                  Automated Billing
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white">
                  Block Leadership
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white">
                  Complaints Tracker
                </a>
              </li>
              <li>
                <a href="#features" className="hover:text-white">
                  Facility Booking
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-[0.86rem] font-bold text-white">
              Product
            </h4>
            <ul className="flex flex-col gap-1.5 text-[0.82rem] text-slate-400">
              <li>
                <a href="#pricing" className="hover:text-white">
                  Pricing Plans
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Explore Demo Roles
                </Link>
              </li>
              <li>
                <a href="#faq" className="hover:text-white">
                  Frequently Asked
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-white">
                  Request Demo
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="mb-3 text-[0.86rem] font-bold text-white">
              Contact Us
            </h4>
            <div className="space-y-1 text-[0.82rem] leading-[1.55] text-slate-400">
              <div>Email: support@sociosmart.com</div>
              <div>Sales: +91 98200 99000</div>
              <div>Location: Mumbai &amp; Bengaluru, India</div>
            </div>
          </div>
        </div>
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-5 text-[0.78rem] text-slate-400">
          <div>&copy; 2026 SocioSmart SaaS Platform. All rights reserved.</div>
          <div className="flex gap-3.5">
            <Link href="/login" className="text-[#99f6e4] hover:underline">
              Staff &amp; Resident Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
