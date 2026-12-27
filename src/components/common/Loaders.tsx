'use client';

import { memo } from 'react';

/**
 * Reusable animated global loader & shimmering skeleton primitives for SocioSmart.
 * Automatically adapts to light and dark themes via globals.css tokens.
 */

export const GlobalLoader = memo(function GlobalLoader({
  label = 'Loading...',
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  const inner = (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 p-6 text-center"
    >
      <div className="relative h-12 w-12">
        <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-[#0f766e]/20 border-t-[#0f766e]" />
        <span
          className="absolute inset-1.5 animate-spin rounded-full border-[3px] border-transparent border-b-[#0d9488]"
          style={{ animationDirection: 'reverse', animationDuration: '0.85s' }}
        />
        <span className="absolute inset-[18px] animate-pulse rounded-full bg-[#0f766e]/60" />
      </div>
      {label && (
        <span className="text-xs font-semibold tracking-wide text-slate-500">
          {label}
        </span>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-white/75 backdrop-blur-sm">
        {inner}
      </div>
    );
  }

  return inner;
});

export const Skeleton = memo(function Skeleton({
  className = '',
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-md ${className}`}
    />
  );
});

export const SkeletonCardGrid = memo(function SkeletonCardGrid({
  count = 4,
  className = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4',
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={className} role="status" aria-label="Loading summary cards">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-3 h-7 w-28" />
              <Skeleton className="mt-2 h-3 w-32" />
            </div>
            <Skeleton className="h-10 w-10 shrink-0 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
});

export const SkeletonTable = memo(function SkeletonTable({
  rows = 6,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div
      role="status"
      aria-label="Loading table data"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="h-3 w-20" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-4 px-5 py-3.5"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: cols }).map((__, cIdx) => (
              <Skeleton key={cIdx} className="h-3.5 w-full max-w-[140px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

export const SkeletonPage = memo(function SkeletonPage() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading page">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-2 h-7 w-64" />
          <Skeleton className="mt-2 h-3.5 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-md" />
          <Skeleton className="h-9 w-28 rounded-md" />
        </div>
      </div>
      <SkeletonCardGrid count={4} />
      <SkeletonTable rows={6} cols={5} />
    </div>
  );
});
