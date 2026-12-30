import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';
import { cn } from '@/lib/cn';

/** Where this page sits in the store. The last step is the page itself unless it has a link. */
export function Crumbs({ steps, className }: { steps: { name: string; href?: string }[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={cn('no-scrollbar -mx-1.5 flex items-center gap-1.5 overflow-x-auto px-1.5 whitespace-nowrap text-[14px] font-semibold text-ink-3', className)}>
      {steps.map((s, i) => (
        <Fragment key={`${s.name}-${i}`}>
          {i > 0 && <ChevronRight className="size-4 shrink-0" aria-hidden />}
          {s.href ? (
            <Link href={s.href} transitionTypes={['nav-back']} className="relative after:absolute after:-inset-y-3 after:-inset-x-1.5 after:content-[''] hover:text-burgundy hover:underline">
              {s.name}
            </Link>
          ) : (
            <span aria-current="page" className="text-ink-2">
              {s.name}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
