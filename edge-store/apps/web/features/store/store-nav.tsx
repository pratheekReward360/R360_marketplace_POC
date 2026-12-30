'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, ChevronRight, Menu, RotateCcw, Store, Tag, X } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { call, store } from '@edge/api';
import { fmtNum } from '@edge/core';
import { apiKey, useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Skeleton } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { CategoryIcon } from './category-icon';
import { StoreImage } from './media';
import { nbName } from './text';

export type NavLink = { id: string; name: string; href: string };
const MENU_FRESH = 5 * 60_000;
/** Departments in the bar: 7 on a small laptop, all nine from 1280px. */
const WIDER = ['', '', '', '', '', '', '', 'max-xl:hidden', 'max-xl:hidden'];
/** Beside the departments on a large screen; always at the foot of the menu. */
const MORE = [
  { href: '/store/c/all?collection=deals', name: 'Offers', Icon: Tag },
  { href: '/store/brands', name: 'Brands', Icon: Store },
  { href: '/store/buy-again', name: 'Buy again', Icon: RotateCcw },
];

/** Under the site header on every store page. The store front places its own, after its phone title and search box. */
export function StoreNav({ links }: { links: NavLink[] }) {
  return usePathname() === '/store' ? null : <StoreBar links={links} />;
}

/** Phone only: the web footer says the same. Pages keep clear of the bar fixed to their bottom edge. */
export function SampleNote() {
  return <p className={cn('container-edge pb-6 text-center t-caption text-ink-3 lg:hidden', usePathname() !== '/store' && 'max-lg:-mt-14 max-lg:pb-24')}>Demo store. Prices, stock and offers are samples.</p>;
}

/** Web: the store's own bar. "All categories" opens the full menu; the rest are the quickest ways in. */
export function StoreBar({ links }: { links: NavLink[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<string>();
  const bar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [room, setRoom] = useState(560);

  // The menu takes the space left under the bar, and closes with Escape or a click anywhere else.
  useEffect(() => {
    if (!open) return;
    const fit = () => setRoom(Math.max(300, window.innerHeight - bar.current!.getBoundingClientRect().bottom - 20));
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    const away = (e: PointerEvent) => !bar.current?.contains(e.target as Element) && setOpen(false);
    fit();
    window.addEventListener('scroll', fit, { passive: true });
    window.addEventListener('resize', fit);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    return () => {
      window.removeEventListener('scroll', fit);
      window.removeEventListener('resize', fit);
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
    };
  }, [open]);

  const link = (on: boolean) => cn('flex h-9 items-center whitespace-nowrap rounded-full px-2.5 text-[14px] font-semibold transition', on ? 'bg-blush text-burgundy' : 'text-ink-2 hover:bg-canvas hover:text-ink');
  return (
    <div ref={bar} className="sticky top-[72px] z-40 hidden border-b border-line bg-white lg:block" onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <nav aria-label="Store" className="container-edge flex h-16 items-center gap-0.5">
        <button
          ref={trigger}
          type="button"
          aria-expanded={open}
          aria-controls="store-menu"
          onClick={() => {
            setTab(links.find((l) => pathname === `/store/c/${l.id}`)?.id);
            setOpen(!open);
          }}
          className={cn('mr-2 flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-3.5 text-[14px] font-bold transition', open ? 'bg-burgundy text-white' : 'bg-blush text-burgundy hover:bg-blush-strong')}
        >
          {open ? <X className="size-[18px]" /> : <Menu className="size-[18px]" />} All categories
        </button>
        {open && (
          <>
            <div aria-hidden className="absolute inset-x-0 top-full h-[calc(100dvh-137px)] bg-ink/35 animate-[vt-fade_160ms_ease-out]" onClick={() => setOpen(false)} />
            <div
              id="store-menu"
              className="absolute inset-x-0 top-full border-b border-line bg-white shadow-overlay animate-[rise-in_180ms_var(--ease-edge)]"
              onClick={(e) => (e.target as Element).closest('a') && setOpen(false)}
            >
              <MegaMenu room={room} tab={tab} onTab={setTab} />
            </div>
          </>
        )}
        {links.slice(0, WIDER.length).map((c, i) => (
          <Link key={c.id} href={c.href} transitionTypes={['nav-forward']} aria-current={pathname === c.href ? 'page' : undefined} className={cn(link(pathname === c.href), WIDER[i])}>
            {c.name}
          </Link>
        ))}
        <span className="flex-1 max-wide:hidden" />
        <span aria-hidden className="mx-2 h-5 w-px shrink-0 bg-line max-wide:hidden" />
        {MORE.map((m) => (
          <Link key={m.href} href={m.href} transitionTypes={['nav-forward']} aria-current={pathname === m.href ? 'page' : undefined} className={cn(link(pathname === m.href), 'max-wide:hidden')}>
            {m.name}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export function StoreNavFallback() {
  return <div className="hidden h-[65px] border-b border-line bg-white lg:block" />;
}

/* ---------------- The menu ---------------- */

function MegaMenu({ room, tab, onTab }: { room: number; tab: string | undefined; onTab: (id: string) => void }) {
  const { data: menu, error, refetch } = useApi(store.getMenu, undefined, { staleTime: MENU_FRESH });
  const departments = menu?.departments ?? [];
  const value = tab ?? departments[0]?.id;

  if (error)
    return (
      <p className="container-edge flex h-40 items-center gap-3 t-body text-ink-2">
        The categories didn’t load.
        <button type="button" onClick={() => refetch()} className="font-bold text-burgundy hover:underline">
          Try again
        </button>
      </p>
    );
  if (!menu)
    return (
      <div className="container-edge grid grid-cols-[280px_minmax(0,1fr)] gap-8 py-5" style={{ height: Math.min(room, 480) }}>
        <div className="space-y-3">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
        <Skeleton className="h-full w-full" />
      </div>
    );

  return (
    <Tabs.Root value={value} onValueChange={onTab} orientation="vertical" className="container-edge grid grid-cols-[280px_minmax(0,1fr)]" style={{ height: Math.min(room, 640) }}>
      <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain border-r border-line pb-10 pr-4 pt-4 [mask-image:linear-gradient(#000_calc(100%-44px),transparent)]">
        <Tabs.List aria-label="Departments" className="space-y-0.5">
          {departments.map((d) => (
            <Row key={d.id} id={d.id} name={d.name} icon={<CategoryIcon name={d.icon} />} onRest={onTab} />
          ))}
        </Tabs.List>
        <ul className="mt-3 space-y-0.5 border-t border-line pt-3">
          {MORE.map(({ href, name, Icon }) => (
            <li key={href}>
              <Link href={href} transitionTypes={['nav-forward']} className="flex min-h-10 items-center gap-3 rounded-md px-3 text-[15px] font-semibold text-ink-2 transition-colors hover:bg-canvas hover:text-ink [&>svg]:size-5 [&>svg]:shrink-0">
                <Icon aria-hidden /> {name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {departments.map((d) => (
        <Tabs.Content key={d.id} value={d.id} tabIndex={-1} className="min-h-0 overflow-y-auto overscroll-contain py-6 pl-8 outline-none">
          <Department d={d} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}

/** One department in the list. A short rest on it opens it, so crossing the list on the way to the right does not. */
function Row({ id, name, icon, onRest }: { id: string; name: string; icon: ReactNode; onRest: (id: string) => void }) {
  const qc = useQueryClient();
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  return (
    <Tabs.Trigger
      value={id}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        void qc.prefetchQuery({ queryKey: apiKey(store.getCategory, { params: { id } }), queryFn: () => call(store.getCategory, { params: { id } }), staleTime: MENU_FRESH });
        rest.current = setTimeout(() => onRest(id), 120);
      }}
      onPointerLeave={() => clearTimeout(rest.current)}
      className="group flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] font-semibold text-ink-2 transition-colors hover:text-ink data-[state=active]:bg-blush data-[state=active]:font-bold data-[state=active]:text-burgundy [&>svg]:size-5 [&>svg]:shrink-0"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <ChevronRight className="!size-4 opacity-0 transition-opacity group-data-[state=active]:opacity-100" aria-hidden />
    </Tabs.Trigger>
  );
}

const SUBS_SHOWN = 6;
type Dept = store.StoreMenu['departments'][number];

/** One department: its categories with what is in them, its brands, and two products. */
function Department({ d }: { d: Dept }) {
  const { data } = useApi(store.getCategory, { params: { id: d.id } }, { staleTime: MENU_FRESH });
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_208px]">
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-4">
          <p className="t-h3 text-ink">{d.name}</p>
          <Link href={d.href} transitionTypes={['nav-forward']} className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-bold text-burgundy hover:underline">
            Shop all {fmtNum(d.count)} <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-5 columns-3 gap-x-6">
          {d.categories.map((c) => {
            const subs = data?.children.find((x) => x.id === c.id)?.children;
            return (
              <section key={c.id} className="mb-5 break-inside-avoid">
                <QuietLink href={c.href} transitionTypes={['nav-forward']} className="block py-1 text-[15px] font-bold leading-5 text-ink hover:text-burgundy">
                  {c.name}
                </QuietLink>
                <ul>
                  {subs
                    ? subs.slice(0, SUBS_SHOWN).map((s) => (
                        <li key={s.id}>
                          <QuietLink href={s.href} transitionTypes={['nav-forward']} className="block py-1 text-[14px] leading-5 text-ink-2 hover:text-burgundy hover:underline">
                            {s.name}
                          </QuietLink>
                        </li>
                      ))
                    : [0, 1, 2].map((i) => (
                        <li key={i} className="py-1.5">
                          <Skeleton className="h-3.5 w-2/3" />
                        </li>
                      ))}
                  {subs && subs.length > SUBS_SHOWN && (
                    <li>
                      <QuietLink href={c.href} transitionTypes={['nav-forward']} className="block py-1 text-[14px] font-bold leading-5 text-burgundy hover:underline">
                        See all {subs.length}
                      </QuietLink>
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
        <div className="mt-4 flex min-h-9 flex-wrap items-center gap-2">
          {data?.brands.slice(0, 7).map((b) => (
            <QuietLink key={b.name} href={b.href} transitionTypes={['nav-forward']} className="flex h-9 items-center rounded-full bg-white px-3.5 text-[14px] font-semibold text-ink-2 ring-1 ring-inset ring-line transition hover:text-burgundy hover:ring-line-strong">
              {b.name}
            </QuietLink>
          ))}
          <Link href="/store/brands" transitionTypes={['nav-forward']} className="flex h-9 items-center px-2 text-[14px] font-bold text-burgundy hover:underline">
            All brands
          </Link>
        </div>
      </div>
      <ul className="hidden space-y-4 xl:block">
        {data
          ? data.featured.slice(0, 2).map((p) => (
              <li key={p.id}>
                <Link href={p.href} transitionTypes={['nav-forward']} className="group block">
                  <StoreImage src={p.image.src} alt="" fit="contain" inset="sm" sizes="208px" className="!aspect-[208/164] rounded-lg border border-line transition group-hover:border-line-strong" />
                  <span className="mt-2 line-clamp-1 block t-caption font-bold text-ink group-hover:text-burgundy">{nbName(p.name)}</span>
                  <span className="t-num block t-caption text-ink-3">{fmtNum(p.price.points)} pts</span>
                </Link>
              </li>
            ))
          : [0, 1].map((i) => <Skeleton key={i} className="h-[204px] w-full rounded-lg" />)}
      </ul>
    </div>
  );
}
