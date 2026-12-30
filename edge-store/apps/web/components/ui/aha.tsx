import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** The AHA! orb — Axis's assistant mark. */
export function AhaOrb({ size = 36, className, glow }: { size?: number; className?: string; glow?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn('relative grid shrink-0 place-items-center rounded-full text-white', glow && 'shadow-[0_6px_22px_-4px_rgb(200_15_85/.6)]', className)}
      style={{ width: size, height: size, background: 'radial-gradient(circle at 30% 25%, #ff4f8f 0%, #c80f55 45%, #6e0f38 100%)' }}
    >
      {size >= 40 ? (
        <span className="font-black italic tracking-tight" style={{ fontSize: size * 0.3 }}>
          AHA!
        </span>
      ) : (
        <svg viewBox="0 0 24 24" width={size * 0.52} height={size * 0.52} fill="currentColor" aria-hidden>
          <path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z" />
          <path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" opacity=".8" />
        </svg>
      )}
    </span>
  );
}

/**
 * The one AHA! tip style (design-review fix #9): lavender strip, orb, one line, optional action.
 */
export function AhaTip({ children, action, className }: { children: ReactNode; action?: { label: string; href?: string; onClick?: () => void }; className?: string }) {
  const actionCls = 'relative max-lg:tap shrink-0 rounded-md px-2.5 py-1.5 text-[14px] font-bold text-burgundy hover:bg-white/60 max-sm:-ml-2.5 max-sm:basis-full max-sm:pl-[52px] max-sm:text-left';
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-lavender px-3.5 py-3 sm:flex-nowrap', className)}>
      <AhaOrb size={30} />
      <p className="min-w-0 flex-1 t-body-s text-ink text-pretty">
        <span className="font-bold text-burgundy">AHA! </span>
        {children}
      </p>
      {action &&
        (action.href ? (
          <Link href={action.href} className={actionCls}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={actionCls}>
            {action.label}
          </button>
        ))}
    </div>
  );
}
