'use client';

import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'link' | 'danger' | 'destructive' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

const base =
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold select-none transition-[background,color,box-shadow,transform] duration-150 ease-[var(--ease-edge)] active:scale-[.97] disabled:pointer-events-none';

// Busy (aria-busy) keeps the button's own colours with a spinner — only a truly disabled button goes grey.
const variants: Record<Variant, string> = {
  primary: 'bg-cta text-white shadow-cta hover:bg-burgundy disabled:bg-line disabled:text-ink-3 disabled:shadow-none aria-busy:bg-cta! aria-busy:text-white! aria-busy:shadow-cta!',
  secondary: 'bg-white text-burgundy ring-1 ring-inset ring-line-strong hover:ring-burgundy hover:bg-blush/50 disabled:text-ink-3 disabled:ring-line aria-busy:text-burgundy! aria-busy:ring-line-strong!',
  soft: 'bg-blush text-burgundy hover:bg-blush-strong disabled:bg-canvas disabled:text-ink-3 aria-busy:bg-blush! aria-busy:text-burgundy!',
  ghost: 'text-burgundy hover:bg-blush disabled:text-ink-3',
  link: 'tap-target text-burgundy hover:underline underline-offset-4 !px-0 !h-auto active:scale-100 disabled:text-ink-3',
  danger: 'bg-white text-danger ring-1 ring-inset ring-danger/30 hover:bg-danger-soft disabled:text-ink-3 disabled:ring-line',
  inverse: 'bg-white text-burgundy hover:bg-blush disabled:bg-white/70 disabled:text-ink-3',
  /** Solid red — the confirm button in destructive sheets (cancel, unlink, reset). `danger` is the outlined trigger. */
  destructive: 'bg-danger text-white hover:bg-[#a51f1f] disabled:bg-line disabled:text-ink-3 aria-busy:bg-danger! aria-busy:text-white!',
};

/** Two control heights only: 44 (md, and the compact `sm` for dense rows) and 56 (lg). */
const sizes: Record<Size, string> = {
  sm: 'h-11 px-4 max-xs:px-3 text-[14px] rounded-md',
  md: 'h-11 px-5 max-xs:px-3.5 text-[16px] rounded-md',
  lg: 'h-14 px-7 text-[16px] rounded-lg',
};

interface Common {
  variant?: Variant;
  size?: Size;
  leading?: ReactNode;
  trailing?: ReactNode;
  loading?: boolean;
  full?: boolean;
  className?: string;
  children?: ReactNode;
}

type AsButton = Common & Omit<ComponentProps<'button'>, keyof Common> & { href?: undefined };
type AsLink = Common & Omit<ComponentProps<typeof Link>, keyof Common> & { href: ComponentProps<typeof Link>['href'] };

export function Button(props: AsButton | AsLink) {
  const { variant = 'primary', size = 'md', leading, trailing, loading, full, className, children, ...rest } = props;
  const cls = cn(base, variants[variant], sizes[size], full && 'w-full', className);
  const inner = (
    <>
      {loading ? <Loader2 className="size-[18px] animate-spin" aria-hidden /> : leading}
      {children !== undefined && <span className="truncate">{children}</span>}
      {!loading && trailing}
    </>
  );
  if ('href' in rest && rest.href !== undefined) {
    return (
      <Link {...(rest as ComponentProps<typeof Link>)} className={cls}>
        {inner}
      </Link>
    );
  }
  const b = rest as ComponentProps<'button'>;
  return (
    <button type="button" {...b} disabled={b.disabled || loading} aria-busy={loading || undefined} className={cls}>
      {inner}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  variant = 'ghost',
  ...rest
}: { label: string; variant?: 'ghost' | 'soft' | 'outline' | 'glass' } & Omit<ComponentProps<'button'>, 'aria-label'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'tap-target inline-flex size-11 shrink-0 items-center justify-center rounded-full transition active:scale-95',
        variant === 'ghost' && 'text-ink-2 hover:bg-ink/5',
        variant === 'soft' && 'bg-blush text-burgundy hover:bg-blush-strong',
        variant === 'outline' && 'bg-white text-ink-2 ring-1 ring-inset ring-line hover:ring-line-strong',
        variant === 'glass' && 'bg-white/85 text-ink shadow-card backdrop-blur hover:bg-white',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
