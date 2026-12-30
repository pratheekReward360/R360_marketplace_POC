'use client';

import { ArrowLeftRight, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Grouped search fields (phone): one card with hairline dividers instead of a stack of separate boxes —
 * the pattern travel apps use for "From ⇄ To / dates / travellers".
 *
 *   <FieldGroup>
 *     <FieldRow swap={<SwapButton onClick={swap} />}>
 *       <FieldCell label="From" value="BOM" sub="Mumbai" big onClick={…} />
 *       <FieldCell label="To" value="GOI" sub="Goa" big align="right" onClick={…} />
 *     </FieldRow>
 *     <FieldRow>…two cells…</FieldRow>
 *     <FieldCell label="Travellers and class" value="2 travellers" sub="Economy" chevron onClick={…} />
 *   </FieldGroup>
 */
export function FieldGroup({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-line overflow-hidden rounded-xl border border-line bg-white', className)}>{children}</div>;
}

/** Two cells side by side with a hairline between them; `swap` sits on that hairline. */
export function FieldRow({ children, swap, className }: { children: ReactNode; swap?: ReactNode; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      {/* the swap sits outside the divided grid, so only the hairline between the two cells is drawn */}
      <div className="grid grid-cols-2 divide-x divide-line">{children}</div>
      {swap && <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">{swap}</div>}
    </div>
  );
}

export function FieldCell({
  label,
  value,
  sub,
  big,
  align = 'left',
  accent,
  chevron,
  icon,
  onClick,
  as = 'button',
  children,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  /** Large value (airport codes, city): 28px. */
  big?: boolean;
  align?: 'left' | 'right';
  /** Value in burgundy: an action rather than a value, like "Add return" or "Any day". */
  accent?: boolean;
  chevron?: boolean;
  icon?: ReactNode;
  onClick?: () => void;
  /** `label` wraps a native input overlay (date / select) passed as children. */
  as?: 'button' | 'label';
  children?: ReactNode;
  className?: string;
}) {
  const Tag = as;
  const right = align === 'right';
  return (
    <Tag
      {...(as === 'button' ? { type: 'button' as const, onClick } : {})}
      className={cn(
        'relative flex w-full min-w-0 items-center gap-3 bg-transparent px-4 text-left transition-colors hover:bg-canvas/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burgundy',
        big ? 'min-h-[88px] py-3' : 'min-h-[72px] py-2.5',
        as === 'label' && 'cursor-pointer focus-within:ring-2 focus-within:ring-inset focus-within:ring-burgundy',
        className,
      )}
    >
      {icon && <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-[18px]">{icon}</span>}
      <span className={cn('flex min-w-0 flex-1 flex-col', right && 'items-end text-right')}>
        <span className="t-micro font-semibold text-ink-3">{label}</span>
        <span className={cn('min-w-0 max-w-full truncate font-bold', big ? 'text-[28px] leading-8 tracking-[-0.01em]' : 'text-[17px] leading-6 max-xs:text-[15px]', accent ? 'text-burgundy' : 'text-ink')}>{value}</span>
        {sub && <span className="min-w-0 max-w-full truncate t-caption text-ink-3">{sub}</span>}
      </span>
      {chevron && <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
      {children}
    </Tag>
  );
}

/** Round swap control that sits on the hairline between From and To. */
export function SwapButton({ onClick, label = 'Swap From and To' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full bg-white text-burgundy shadow-card ring-1 ring-line transition hover:ring-burgundy active:rotate-180 active:scale-95 motion-safe:duration-300"
    >
      <ArrowLeftRight className="size-[18px]" />
    </button>
  );
}
