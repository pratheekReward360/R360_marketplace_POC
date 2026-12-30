import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * The one list row: leading visual, title + sub, trailing value/action. Min height 64.
 * Put rows inside a Card with `divide-y divide-line`.
 */
export function ListRow({
  leading,
  title,
  sub,
  trailing,
  href,
  onClick,
  chevron,
  className,
}: {
  leading?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  chevron?: boolean;
  className?: string;
}) {
  const body = (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 t-body font-bold text-ink">{title}</div>
        {sub && <div className="mt-0.5 line-clamp-2 t-body-s text-ink-2">{sub}</div>}
      </div>
      {trailing && <div className="shrink-0 text-right">{trailing}</div>}
      {chevron && <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />}
    </>
  );
  const cls = cn('flex min-h-16 w-full items-center gap-3.5 px-4 py-3 text-left lg:px-5', (href || onClick) && 'transition-colors hover:bg-canvas/70 active:bg-canvas', className);
  if (href)
    return (
      <Link href={href} className={cls} transitionTypes={['nav-forward']}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    );
  return <div className={cls}>{body}</div>;
}
