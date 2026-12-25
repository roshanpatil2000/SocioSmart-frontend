'use client';

import { useState } from 'react';
import Link from 'next/link';

interface LandingPlan {
  name: string;
  description: string;
  priceMonthly: number;
  priceYearly: number;
  featured: boolean;
  features: string[];
}

const PRICING_PLANS: LandingPlan[] = [
  {
    name: 'Starter Community',
    description:
      'Ideal for small residential societies and standalone apartments.',
    priceMonthly: 999,
    priceYearly: 10190,
    featured: false,
    features: ['Up to 60 Units', 'Maintenance Billing', 'Visitor Gatekeeper'],
  },
  {
    name: 'Professional Society',
    description:
      'Ideal for mid-sized gated communities and multi-wing housing societies.',
    priceMonthly: 4999,
    priceYearly: 50990,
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
    priceMonthly: 9999,
    priceYearly: 101990,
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

function formatINR(value: number): string {
  return `₹ ${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function PricingSection() {
  const [billingView, setBillingView] = useState<'yearly' | 'monthly'>('yearly');

  const savingsPcts = PRICING_PLANS.map((p) => {
    const monthlyAnnualized = p.priceMonthly * 12;
    if (monthlyAnnualized <= 0 || p.priceYearly >= monthlyAnnualized) return 0;
    return Math.round(
      ((monthlyAnnualized - p.priceYearly) / monthlyAnnualized) * 100,
    );
  }).filter((pct) => pct > 0);
  const maxSavingsPct = savingsPcts.length > 0 ? Math.max(...savingsPcts) : 0;

  return (
    <section id="pricing" className="mx-auto max-w-[1140px] px-5 py-16">
      <div className="mx-auto mb-8 max-w-[650px] text-center">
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

      {/* Annually / Monthly Segmented Toggle */}
      <div className="mb-10 flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setBillingView('yearly')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              billingView === 'yearly'
                ? 'bg-slate-100 text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <span>Annually</span>
            {maxSavingsPct > 0 && (
              <span className="rounded-full border border-transparent bg-green-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-800">
                Save {maxSavingsPct}%
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setBillingView('monthly')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              billingView === 'monthly'
                ? 'bg-slate-100 text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {PRICING_PLANS.map((plan) => {
          const showYearly = billingView === 'yearly' && plan.priceYearly > 0;
          const heroPrice = showYearly
            ? plan.priceYearly / 12
            : plan.priceMonthly;

          return (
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
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[2.1rem] font-extrabold tracking-tight text-slate-900">
                    {formatINR(heroPrice)}
                  </span>
                  <span className="text-[0.85rem] text-slate-500"> / month</span>
                </div>
                <div className="mt-1 text-[0.76rem] text-slate-500">
                  {showYearly ? (
                    <span>
                      <strong className="text-slate-800">
                        {formatINR(plan.priceYearly)}
                      </strong>{' '}
                      billed annually
                    </span>
                  ) : (
                    <span>
                      Billed monthly &bull;{' '}
                      <strong className="text-slate-800">
                        {formatINR(plan.priceMonthly * 12)}
                      </strong>{' '}
                      / year
                    </span>
                  )}
                </div>
              </div>

              <ul className="mb-[26px] flex flex-1 flex-col gap-2">
                {plan.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-center gap-2 text-[0.84rem] text-slate-700"
                  >
                    <i
                      aria-hidden="true"
                      className="fi fi-rr-check shrink-0 text-xs leading-none text-[#15803d]"
                    />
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
          );
        })}
      </div>
    </section>
  );
}
