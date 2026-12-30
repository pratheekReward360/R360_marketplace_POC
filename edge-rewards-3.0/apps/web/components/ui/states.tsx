'use client';

import { AlertTriangle, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { isApiError } from '@edge/api';
import { cn } from '@/lib/cn';
import { Button } from './button';

/** Shimmer placeholder. Compose skeletons with the same shapes as the real content. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative max-w-full overflow-hidden rounded-md bg-[#E9ECF1]', className)} aria-hidden>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.4s_infinite] bg-gradient-to-r from-transparent via-white/60 to-transparent" />
    </div>
  );
}

export function SkeletonCard({ className, lines = 2, media = true }: { className?: string; lines?: number; media?: boolean }) {
  return (
    <div className={cn('rounded-lg border border-line bg-white p-3', className)}>
      {media && <Skeleton className="aspect-[4/3] w-full rounded-md" />}
      <div className="mt-3 space-y-2">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn('h-3.5', i === lines - 1 ? 'w-1/2' : 'w-4/5')} />
        ))}
      </div>
    </div>
  );
}

/** Friendly empty state. One illustration slot, one line, one action. */
export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      {icon && <div className="mb-5 grid size-20 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-9">{icon}</div>}
      <h3 className="t-h3 text-ink text-balance">{title}</h3>
      {body && <p className="mt-2 max-w-[420px] t-body text-ink-2 text-balance">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Error with retry. Understands ApiError (e.g. 501 = not built yet in the mock). */
export function ErrorState({ error, onRetry, className }: { error?: unknown; onRetry?: () => void; className?: string }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const msg = isApiError(error) ? error.message : 'Please try again in a moment.';
  return (
    <EmptyState
      className={className}
      icon={offline ? <WifiOff /> : <AlertTriangle />}
      title={offline ? "You're offline" : 'Something went wrong'}
      body={offline ? 'Check your connection. We will pick up where you left off.' : msg}
      action={onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    />
  );
}
