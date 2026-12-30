'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { ArrowRight, Search, Store, WalletCards, X } from 'lucide-react';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { vouchers } from '@edge/api';
import { fmtDayMonth, fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { useWalletAfterHydration } from './use-brand';
import { cn } from '@/lib/cn';
import { AhaTip, Button, Card, EmptyState, ErrorState, Eyebrow, PageHeader, Points, Section, SectionHeader, Sheet, Skeleton, TextField, Title } from '@/components/ui';
import { CategoryIcon, GiftCardArt } from './art';
import { BrandFilters, BrandGrid, BrandGridSkeleton, type ModeFilter, type SortKey } from './brand-grid';

const MODES = ['all', 'online', 'instore'] as const;
const SORTS = ['popular', 'points', 'name'] as const;

export function VouchersHome() {
  const [f, setF] = useQueryStates(
    { q: parseAsString.withDefault(''), mode: parseAsStringLiteral(MODES).withDefault('all'), sort: parseAsStringLiteral(SORTS).withDefault('popular') },
    { history: 'replace' },
  );
  const q = useDeferredValue(f.q.trim());
  const home = useApi(vouchers.getHome);
  const list = useApi(vouchers.listBrands, { query: { q: q || undefined, mode: f.mode === 'all' ? undefined : f.mode, sort: f.sort } }, { placeholderData: (prev) => prev });
  const searching = q.length > 0;

  return (
    <>
      <PageHeader
        back={{ href: '/', label: 'Home' }}
        eyebrow="Gift cards & vouchers"
        lead="Curated "
        accent="for you"
        phoneTitle="Gift cards & vouchers"
        sub="Instant e-gift cards from India’s favourite brands. Pay with points, card, or both."
        band
        phoneActions={[{ icon: <WalletCards />, label: 'My vouchers', href: '/vouchers/wallet' }]}
        actions={<BalanceCard className="w-[400px]" />}
      >
        <div className="mt-5 flex flex-col gap-3 lg:mt-6 lg:flex-row lg:items-center lg:gap-4">
          <TextField
            aria-label="Search brands"
            placeholder="Search brands, like Swiggy, Croma or Uber"
            value={f.q}
            onChange={(e) => setF({ q: e.target.value || null })}
            leading={<Search className="size-5" />}
            trailing={
              f.q ? (
                <button type="button" aria-label="Clear search" onClick={() => setF({ q: null })} className="tap-target grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                  <X className="size-4" />
                </button>
              ) : undefined
            }
            className="flex-1 [&_input]:h-14 [&_input]:rounded-lg"
          />
          <Button href="/vouchers/wallet" size="lg" variant="secondary" leading={<WalletCards className="size-5" />} className="max-lg:hidden" transitionTypes={['nav-forward']}>
            My vouchers{home.data?.wallet.active ? ` · ${home.data.wallet.active}` : ''}
          </Button>
          <BalanceCard className="lg:hidden" />
        </div>
      </PageHeader>

      {searching ? (
        <div className="container-edge py-8 lg:py-12">
          <SectionHeader size="h2" lead="Results for " accent={`“${q}”`} />
          <BrandResults list={list} mode={f.mode} sort={f.sort} setF={setF} onClear={() => setF({ q: null })} q={q} />
        </div>
      ) : (
        <>
          <div className="container-edge pt-6 lg:pt-8">
            <Categories categories={home.data?.categories} />
            {home.data?.tip && (
              <AhaTip className="mt-5 lg:mt-6" action={{ label: home.data.tip.cta, href: home.data.tip.href }}>
                {home.data.tip.text}
              </AhaTip>
            )}
            {home.error && <ErrorState error={home.error} onRetry={() => home.refetch()} />}
          </div>

          <section id="brands" className="container-edge scroll-mt-[136px] pb-10 pt-8 lg:pb-20 lg:pt-10">
            <BrandResults list={list} mode={f.mode} sort={f.sort} setF={setF} q="" title />
          </section>

          <GiftPromo />

          <Partners partners={home.data?.partners} />
        </>
      )}
    </>
  );
}

/* ---------------- Header pieces ---------------- */

function BalanceCard({ className }: { className?: string }) {
  const { data: w, isPending } = useWalletAfterHydration();
  return (
    <Card className={cn('flex items-center gap-4 px-4 py-3.5 text-left lg:px-5', className)}>
      <div className="min-w-0 flex-1">
        <p className="t-eyebrow text-ink-3">Your balance</p>
        {isPending || !w ? (
          <Skeleton className="mt-1.5 h-6 w-36" />
        ) : (
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
            <Points value={w.points} size="lg" animate />
            <span className="t-caption text-ink-3">worth {fmtINR(w.worthInr)}</span>
          </p>
        )}
      </div>
      {w?.expiring ? (
        <Link href="/points/expiring" className="shrink-0 rounded-md bg-warning-soft px-2.5 py-1.5 text-right transition hover:brightness-[.98]">
          <span className="block t-micro font-bold text-warning">{w.expiring.points.toLocaleString('en-IN')} pts expire</span>
          <span className="block t-micro text-warning">on {fmtDayMonth(w.expiring.on)}</span>
        </Link>
      ) : null}
    </Card>
  );
}

/* ---------------- Categories ---------------- */

function Categories({ categories }: { categories?: vouchers.VoucherCategory[] }) {
  return (
    <div>
      <h2 className="mb-3 t-h4 text-ink lg:sr-only">Shop by category</h2>
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-9 lg:gap-3 lg:overflow-visible lg:px-0 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)]">
        {(categories ?? Array.from({ length: 9 }, () => null)).map((c, i) =>
          c ? (
            <Link
              key={c.id}
              href={`/vouchers/c/${c.id}`}
              transitionTypes={['nav-forward']}
              className="group flex w-[104px] shrink-0 flex-col items-center rounded-lg border border-line bg-white px-2 pb-2.5 pt-3 text-center shadow-card transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised lg:w-auto"
            >
              <span className="grid size-10 place-items-center rounded-[12px] bg-blush text-burgundy transition group-hover:bg-burgundy group-hover:text-white">
                <CategoryIcon icon={c.icon} className="size-5" />
              </span>
              <span className="mt-2 line-clamp-1 t-body-s font-bold text-ink">{c.title}</span>
              <span className="t-micro text-ink-3">{c.count === 1 ? '1 brand' : `${c.count} brands`}</span>
            </Link>
          ) : (
            <Skeleton key={i} className="h-[98px] w-[104px] shrink-0 rounded-lg lg:w-auto" />
          ),
        )}
      </div>
    </div>
  );
}

/* ---------------- Brand results ---------------- */

type ListQ = ReturnType<typeof useApi<typeof vouchers.listBrands>>;
type SetF = (v: Partial<{ q: string | null; mode: ModeFilter | null; sort: SortKey | null }>) => void;

function BrandResults({ list, mode, sort, setF, q, onClear, title }: { list: ListQ; mode: ModeFilter; sort: SortKey; setF: SetF; q: string; onClear?: () => void; title?: boolean }) {
  return (
    <>
      <div className={cn('mb-5 flex flex-col gap-4 lg:mb-6 lg:flex-row lg:items-end lg:justify-between', !title && list.data?.counts.all === 0 && 'hidden')}>
        {title && (
          <div>
            <Eyebrow className="mb-2">{list.data ? `${list.data.counts.all} brands · instant delivery` : 'Brands'}</Eyebrow>
            <Title size="h2" lead="Every brand, " accent="instantly" />
          </div>
        )}
        <BrandFilters className="lg:ml-auto" mode={mode} onMode={(m) => setF({ mode: m === 'all' ? null : m })} sort={sort} onSort={(s) => setF({ sort: s === 'popular' ? null : s })} counts={list.data?.counts} />
      </div>
      {list.error ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <BrandGridSkeleton />
      ) : list.data.items.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title={q ? `No brands match “${q}”` : 'No brands here yet'}
          body={mode !== 'all' ? `Try ${mode === 'online' ? 'in-store' : 'online'} brands, or clear the filter.` : 'Try a brand name like Swiggy, or browse by category.'}
          action={
            <Button variant="secondary" onClick={() => (q && onClear ? onClear() : setF({ mode: null }))}>
              {q ? 'Clear search' : 'Show all brands'}
            </Button>
          }
        />
      ) : (
        <div className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
          <BrandGrid brands={list.data.items} />
        </div>
      )}
    </>
  );
}

/* ---------------- Gift promo ---------------- */

const FAN = [
  { theme: 'birthday' as const, headline: 'Happy birthday', brand: { name: 'Myntra', logo: '/EdgeRewards3.0/assets/brands/vouchers/myntra.png' }, amount: 2000, cls: '-rotate-[8deg] -translate-x-[22%] translate-y-[2%]' },
  { theme: 'thanks' as const, headline: 'Thank you', brand: { name: 'Starbucks', logo: '/EdgeRewards3.0/assets/brands/vouchers/starbucks.png' }, amount: 500, cls: 'rotate-[7deg] translate-x-[22%] -translate-y-[4%]' },
  { theme: 'celebrate' as const, headline: 'Congratulations', brand: { name: 'Croma', logo: '/EdgeRewards3.0/assets/brands/vouchers/croma.png' }, amount: 5000, cls: 'translate-y-[16%]' },
];

function GiftPromo() {
  return (
    <Section tone="lavender">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <div>
          <SectionHeader eyebrow="Gifting" lead="Send a gift card in " accent="30 seconds" sub="Pick a brand and an amount, add a note and a design. We deliver it by email or SMS — right now, or on the day." className="mb-6" />
          <ol className="space-y-3">
            {['Pick a brand and an amount', 'Add their name, a message and a card design', 'Send now or schedule it for the big day'].map((s, i) => (
              <li key={s} className="flex items-center gap-3 t-body text-ink">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-burgundy text-[13px] font-bold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Button href="#brands" className="mt-7" trailing={<ArrowRight className="size-4" />}>
            Pick a brand to gift
          </Button>
        </div>
        <div className="relative mx-auto aspect-[1.45] w-full max-w-[520px]" aria-hidden>
          {FAN.map((c) => (
            <div key={c.theme} className={cn('absolute left-1/2 top-[8%] w-[66%] -ml-[33%]', c.cls)}>
              <GiftCardArt theme={c.theme} headline={c.headline} brand={c.brand} amount={c.amount} />
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ---------------- In-store partners ---------------- */

type Partner = NonNullable<ReturnType<typeof useApi<typeof vouchers.getHome>>['data']>['partners'][number];

function Partners({ partners }: { partners?: Partner[] }) {
  const [open, setOpen] = useState<Partner | null>(null);
  return (
    <Section tone="white">
      <SectionHeader eyebrow="In-store" lead="Pay with points " accent="in store" sub="At partner stores, pay at the counter with your EDGE REWARD Points. No voucher needed." />
      <div className="grid grid-cols-3 gap-3 lg:grid-cols-6 lg:gap-5">
        {(partners ?? Array.from({ length: 12 }, () => null)).map((p, i) =>
          p ? (
            <button key={p.id} type="button" onClick={() => setOpen(p)} className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white text-left shadow-card transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised">
              <span className="relative block aspect-[3/2] bg-[radial-gradient(120%_90%_at_50%_20%,#fff,#F6F2F8)]">
                <span className="absolute inset-[16%_12%]">
                  <Image src={p.mark} alt={p.name} fill sizes="(min-width:1024px) 180px, 30vw" className="object-contain" />
                </span>
              </span>
              <span className="flex flex-1 flex-col border-t border-line px-2.5 py-2 lg:px-3 lg:py-2.5">
                <span className="line-clamp-2 min-h-[34px] text-[13px] font-bold leading-[17px] text-ink lg:min-h-0 lg:truncate lg:text-[14px] lg:leading-5">{p.name}</span>
                <span className="mt-auto pt-0.5 t-micro text-ink-3">{p.stores}</span>
              </span>
            </button>
          ) : (
            <Skeleton key={i} className="aspect-[4/3.6] rounded-lg" />
          ),
        )}
      </div>
      <Sheet
        open={!!open}
        onOpenChange={(v) => !v && setOpen(null)}
        size="sm"
        title={open ? `Pay with points at ${open.name}` : ''}
        description={open?.stores ? `Works at ${open.stores}.` : undefined}
        footer={
          open && (
            <Button href={open.href} full size="lg" variant="secondary" transitionTypes={['nav-forward']}>
              Or buy a {open.name} e-voucher
            </Button>
          )
        }
      >
        <ol className="space-y-4">
          {[
            ['Tell the cashier', 'Say you’ll pay with Axis Bank EDGE REWARD Points.'],
            ['Share your mobile number', 'The one registered with Axis Bank.'],
            ['Confirm with OTP', 'Points come off your balance instantly. Pay any balance by card.'],
          ].map(([t, b], i) => (
            <li key={t} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-burgundy text-[13px] font-bold text-white">{i + 1}</span>
              <span>
                <span className="block t-body font-bold text-ink">{t}</span>
                <span className="block t-body-s text-ink-2">{b}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex items-center gap-2 rounded-md bg-canvas px-3 py-2.5 t-caption text-ink-2">
          <Store className="size-4 shrink-0 text-burgundy" /> 1 point = ₹0.20 at the counter, the same as online.
        </p>
      </Sheet>
    </Section>
  );
}

export function VouchersHomeSkeleton() {
  return (
    <div className="container-edge py-8">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-6 h-14 w-full max-w-[720px]" />
      <div className="mt-10">
        <BrandGridSkeleton />
      </div>
    </div>
  );
}

