'use client';

import { AlertTriangle, WifiOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { isApiError } from '@edge/api';
import { cn } from '@/lib/cn';
import { Button } from './button';

/** Shimmer placeholder. Compose skeletons with the same shapes as the real content. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-md bg-[#E9ECF1]', className)} aria-hidden>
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

/** Tells screen readers about a change they cannot see, such as "154 products" after a filter. Keep it on the page and change its text. */
export function LiveStatus({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}

/** Friendly empty state. One illustration slot, one line, one action. Always on one white card: its own, or the card or sheet it sits in. */
export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center rounded-lg border border-line bg-surface px-6 py-14 text-center shadow-card in-data-card:border-0 in-data-card:bg-transparent in-data-card:shadow-none in-[[role=dialog]]:border-0 in-[[role=dialog]]:bg-transparent in-[[role=dialog]]:shadow-none', className)}>
      {icon && <div className="mb-5 grid size-20 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-9">{icon}</div>}
      <h2 className="max-w-full t-h3 text-ink text-balance">{title}</h2>
      {body && <p className="mt-2 max-w-[min(420px,100%)] t-body text-ink-2 text-balance">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Error with retry. Understands ApiError (e.g. 501 = not built yet in the mock). */
export function ErrorState({ error, onRetry, className }: { error?: unknown; onRetry?: () => void; className?: string }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  // Only messages written for customers: a server fault or a refused address says nothing useful.
  const msg = isApiError(error) && error.status < 500 && !['invalid_request', 'http_error'].includes(error.code) ? error.message : 'Please try again in a moment.';
  return (
    <EmptyState
      className={className}
      icon={offline ? <WifiOff /> : <AlertTriangle />}
      title={offline ? 'You’re offline' : 'Something went wrong'}
      body={offline ? 'We’ll reconnect and pick up where you left off.' : msg}
      action={onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    />
  );
}
