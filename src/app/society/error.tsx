'use client';

import { ErrorFallback } from '@/components/common/ErrorFallback';

export default function SocietyError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallback
      error={error}
      reset={reset}
      homeHref="/society"
      homeLabel="Back to Society Portal"
    />
  );
}
