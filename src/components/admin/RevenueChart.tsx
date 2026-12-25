'use client';

export function RevenueChart() {
  return (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] lg:col-span-2">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <i
            aria-hidden="true"
            className="fi fi-rr-chart-histogram text-base leading-none text-[#0f766e]"
          />
          <span>Platform Revenue &amp; Onboarding Trajectory</span>
        </div>
        <span className="rounded-full bg-[#0f766e]/10 px-2.5 py-0.5 text-[0.7rem] font-bold text-[#0f766e]">
          Coming Soon
        </span>
      </div>
      <div className="flex h-[260px] flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0f766e]/10 text-[#0f766e]">
          <i
            aria-hidden="true"
            className="fi fi-rr-chart-histogram text-xl leading-none"
          />
        </div>
        <h3 className="text-sm font-bold text-slate-900">
          Revenue Analytics — Coming Soon
        </h3>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          This chart will display real monthly SaaS revenue and society
          onboarding trends once the Billing module is live.
        </p>
      </div>
    </div>
  );
}
