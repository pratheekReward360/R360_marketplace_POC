'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { TAB_ROOTS } from '@/lib/nav';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Eyebrow, Title } from './title';

/**
 * The one page header (design-review fix #7).
 *  - Phone: sticky app bar with a back arrow and a small left-aligned title that fades in once the
 *    large title scrolls away (iOS large-title pattern), plus the large title in the page.
 *  - Web: a title band with a small "← Back" link, eyebrow, light + black-italic title, sub-copy, actions.
 * The eyebrow names the section ("Travel EDGE"), never repeats the title.
 */
export function PageHeader({
  back,
  eyebrow,
  lead,
  accent,
  sub,
  actions,
  phoneTitle,
  phoneActions,
  band = false,
  children,
  className,
}: {
  back?: { href: string; label: string };
  eyebrow?: ReactNode;
  lead?: ReactNode;
  accent?: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  /** Short title for the phone app bar. Defaults to lead + accent. */
  phoneTitle?: string;
  /** Phone app-bar actions: plain 44px icon buttons (one style everywhere). When set, `actions` show on web only. */
  phoneActions?: { icon: ReactNode; label: string; href?: string; onClick?: () => void }[];
  /** White band behind the web header. */
  band?: boolean;
  children?: ReactNode;
  className?: string;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e!.isIntersecting), { rootMargin: '-72px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const small = phoneTitle ?? [lead, accent].filter((x) => typeof x === 'string').join('').trim();
  // Back to Home is redundant where the tab bar shows (and on web, where the nav is always there).
  const pathname = usePathname();
  const backLink = back && !(back.href === '/' && TAB_ROOTS.includes(pathname)) ? back : undefined;
  const webBack = backLink && backLink.href !== '/' ? backLink : undefined;

  return (
    <>
      {/* Phone app bar — only on pages that go back somewhere (section roots use the large title alone) */}
      {backLink && (
        <div className={cn('sticky top-0 z-40 flex h-14 items-center gap-1 px-2 transition-colors lg:hidden', 'border-b', scrolled ? 'border-line bg-white' : 'border-transparent bg-canvas')} style={{ viewTransitionName: 'page-appbar' }}>
          <BackButton href={backLink.href} label={backLink.label} />
          <p className={cn('min-w-0 flex-1 truncate text-[17px] font-bold text-ink transition-opacity duration-200', scrolled ? 'opacity-100' : 'opacity-0')}>{small}</p>
          <PhoneActions phoneActions={phoneActions} actions={actions} className="pr-1" />
        </div>
      )}

      <header className={cn(band && 'lg:border-b lg:border-line lg:bg-surface', className)}>
        <div className={cn('container-edge pb-5 lg:pb-8 lg:pt-8', backLink ? 'pt-1' : 'pt-5')}>
          {webBack && (
            <Link href={webBack.href} transitionTypes={['nav-back']} className="mb-4 hidden items-center gap-1.5 text-[14px] font-bold text-ink-2 hover:text-burgundy lg:inline-flex">
              <ArrowLeft className="size-4" /> {webBack.label}
            </Link>
          )}
          <div className="flex items-end justify-between gap-6">
            <div className="min-w-0">
              {eyebrow && <Eyebrow className="mb-2">{eyebrow}</Eyebrow>}
              <Title as="h1" size="h1" lead={lead} accent={accent} />
              {/* The app-bar title fades in the moment the large title has gone under the bar — no gap with neither. */}
              <div ref={sentinel} aria-hidden />
              {sub && <div className="mt-2 t-body text-ink-2 lg:t-body-l">{sub}</div>}
            </div>
            {actions && <div className="hidden shrink-0 items-center gap-2 lg:flex">{actions}</div>}
            {!backLink && <PhoneActions phoneActions={phoneActions} actions={actions} className="-mr-2 self-start lg:hidden" />}
          </div>
          {!phoneActions && actions && <div className="mt-4 flex flex-wrap gap-2 lg:hidden">{actions}</div>}
          {children}
        </div>
      </header>
    </>
  );
}

type PhoneAction = { icon: ReactNode; label: string; href?: string; onClick?: () => void };

/** Phone header buttons: one plain 44px icon style. Falls back to the page's `actions` when none are given. */
function PhoneActions({ phoneActions, className }: { phoneActions?: PhoneAction[]; actions?: ReactNode; className?: string }) {
  if (!phoneActions) return null;
  const cls = 'grid size-11 place-items-center rounded-full text-ink hover:bg-ink/5 [&_svg]:size-[22px]';
  return (
    <div className={cn('flex shrink-0 items-center', className)}>
      {phoneActions.map((a) =>
        a.href ? (
          <Link key={a.label} href={a.href} aria-label={a.label} className={cls}>
            {a.icon}
          </Link>
        ) : (
          <button key={a.label} type="button" onClick={a.onClick} aria-label={a.label} className={cls}>
            {a.icon}
          </button>
        ),
      )}
    </div>
  );
}

export function BackButton({ href, label, className, onDark }: { href: string; label: string; className?: string; onDark?: boolean }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={`Back to ${label}`}
      onClick={() => {
        // Go back in history when we came from inside the app; otherwise go to the parent page.
        if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
        else router.push(href, { transitionTypes: ['nav-back'] } as never);
      }}
      className={cn('grid size-11 shrink-0 place-items-center rounded-full transition active:scale-95', onDark ? 'bg-white/90 text-ink shadow-card backdrop-blur' : 'text-ink hover:bg-ink/5', className)}
    >
      <ArrowLeft className="size-[22px]" />
    </button>
  );
}
