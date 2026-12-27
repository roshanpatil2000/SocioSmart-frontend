'use client';

import { memo } from 'react';
import Link from 'next/link';

export const ErrorFallback = memo(function ErrorFallback({
  error,
  reset,
  homeHref = '/',
  homeLabel = 'Go Home',
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  return (
    <div
      role="alert"
      className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
        <i
          aria-hidden="true"
          className="fi fi-rr-exclamation text-xl leading-none"
        />
      </div>
      <h2 className="text-lg font-bold text-slate-900">
        Something went wrong
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-slate-500">
        {error.message || 'An unexpected error occurred while loading this page.'}
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-slate-400">
          Reference: {error.digest}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-md bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0d655f]"
        >
          <i
            aria-hidden="true"
            className="fi fi-rr-refresh text-xs leading-none"
          />
          <span>Try Again</span>
        </button>
        <Link
          href={homeHref}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <span>{homeLabel}</span>
        </Link>
      </div>
    </div>
  );
});
