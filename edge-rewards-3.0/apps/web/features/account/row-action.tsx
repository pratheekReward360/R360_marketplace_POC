'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Card footer bar: a hairline, then text actions with a full 44px tap height. */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('-mx-5 -mb-5 mt-auto flex items-center gap-6 border-t border-line px-5 py-1', className)}>{children}</div>;
}

/** A text action in a card footer. `danger` for destructive actions (Delete, Remove). */
export function RowAction({ icon, children, onClick, danger, disabled, className }: { icon?: ReactNode; children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn('inline-flex h-11 items-center gap-1.5 t-body-s font-bold underline-offset-4 transition hover:underline disabled:text-ink-3 [&_svg]:size-4', danger ? 'text-danger' : 'text-burgundy', className)}
    >
      {icon}
      {children}
    </button>
  );
}
