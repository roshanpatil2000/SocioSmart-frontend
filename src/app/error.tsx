'use client';

import { ErrorFallback } from '@/components/common/ErrorFallback';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <ErrorFallback
          error={error}
          reset={reset}
          homeHref="/"
          homeLabel="Return Home"
        />
      </div>
    </div>
  );
}
