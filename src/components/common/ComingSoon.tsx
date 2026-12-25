import Link from 'next/link';

interface ComingSoonProps {
  title?: string;
  backHref?: string;
  backLabel?: string;
}

export function ComingSoon({
  title = 'Coming Soon',
  backHref = '/admin',
  backLabel = 'Back to Dashboard',
}: ComingSoonProps) {
  return (
    <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#f0fdfa] text-[#0f766e]">
          <i
            aria-hidden="true"
            className="fi fi-rr-time-fast text-2xl leading-none"
          />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">
          This module is currently under development and will be available soon.
        </p>
        <Link
          href={backHref}
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0d655f]"
        >
          <i
            aria-hidden="true"
            className="fi fi-rr-arrow-left text-xs leading-none"
          />
          <span>{backLabel}</span>
        </Link>
      </div>
    </div>
  );
}
