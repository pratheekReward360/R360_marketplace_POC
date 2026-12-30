import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { nb } from '@edge/core';
import { cn } from '@/lib/cn';

/**
 * Axis title: light lead + black-italic burgundy accent.
 *   <Title as="h1" size="h1" lead="Your next trip " accent="sorted" />
 * Use the accent once per chapter. Sub-headings (size h3) never take the accent.
 */
export function Title({
  lead,
  accent,
  trail,
  as: Tag = 'h2',
  size = 'h1',
  className,
  onDark,
}: {
  lead?: ReactNode;
  accent?: ReactNode;
  trail?: ReactNode;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  size?: 'hero' | 'h1' | 'h2' | 'h3';
  className?: string;
  onDark?: boolean;
}) {
  const sizeCls = { hero: 't-hero', h1: 't-h1', h2: 't-h2', h3: 't-h3' }[size];
  return (
    <Tag className={cn(sizeCls, onDark ? 'text-white' : 'text-ink', size === 'h3' ? 'font-bold' : 'title-lead', 'text-balance', className)}>
      {typeof lead === 'string' ? nb(lead) : lead}
      {accent && size !== 'h3' && <span className={cn('title-accent', onDark && 'text-white')}>{typeof accent === 'string' ? nb(accent) : accent}</span>}
      {accent && size === 'h3' && <span>{typeof accent === 'string' ? nb(accent) : accent}</span>}
      {trail}
    </Tag>
  );
}

export function Eyebrow({ children, className, onDark }: { children: ReactNode; className?: string; onDark?: boolean }) {
  return <p className={cn('t-eyebrow', onDark ? 'text-white/80' : 'text-burgundy', className)}>{children}</p>;
}

export function ArrowLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn('tap-target group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[15px] font-bold text-burgundy', className)}>
      {children}
      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/**
 * Chapter header: optional eyebrow, title, sub-copy and an action on the right.
 *   <SectionHeader eyebrow="Travel EDGE" lead="Your next trip sorted with " accent="Travel EDGE" action={{ href, label }} />
 */
export function SectionHeader({
  eyebrow,
  lead,
  accent,
  sub,
  action,
  size = 'h1',
  className,
}: {
  eyebrow?: ReactNode;
  lead?: ReactNode;
  accent?: ReactNode;
  sub?: ReactNode;
  action?: { href: string; label: string };
  size?: 'h1' | 'h2' | 'h3';
  className?: string;
}) {
  return (
    <div className={cn('mb-6 flex items-start justify-between gap-6 lg:mb-8 lg:items-end', className)}>
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
        <Title lead={lead} accent={accent} size={size} />
        {sub && <p className="mt-2 max-w-[680px] t-body text-ink-2 lg:t-body-l">{sub}</p>}
      </div>
      {action && <ArrowLink href={action.href} className={cn('mb-1 shrink-0 whitespace-nowrap max-lg:text-[14px]', eyebrow ? 'max-lg:mt-7' : 'max-lg:mt-2')}>{action.label}</ArrowLink>}
    </div>
  );
}

/** Vertical rhythm for chapters: 80px apart on web, 40px on phone. */
export function Section({ children, className, tone = 'none', id }: { children: ReactNode; className?: string; tone?: 'none' | 'white' | 'lavender'; id?: string }) {
  return (
    <section id={id} className={cn('py-10 lg:py-20', tone === 'white' && 'bg-surface', tone === 'lavender' && 'bg-lavender', className)}>
      <div className="container-edge">{children}</div>
    </section>
  );
}
