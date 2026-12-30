'use client';

import { ErrorState } from '@/components/ui';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="container-edge py-16">
      <ErrorState error={error} onRetry={reset} />
    </div>
  );
}
