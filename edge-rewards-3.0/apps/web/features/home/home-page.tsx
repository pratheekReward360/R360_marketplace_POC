'use client';

/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { home, store } from '@edge/api';
import { fmtDayAuto, fmtDayMonth, fmtINR } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaOrb, AhaTip, ArrowLink, Badge, BrandLogo, Button, Card, Chip, ChipRow, IconTile, Rail, Section, SectionHeader, SkeletonCard, Title, toast } from '@/components/ui';
import { BrandBubble, CategoryTile, DestinationCard, ProductCard, PromoCard, VoucherCard } from '@/components/commerce/cards';
import { useWishlist } from '@/features/store/hooks';
import { AhaTeaser } from './aha-teaser';
import { Glance } from './glance';
import { HeroPhone, HeroWeb } from './hero';
import { TravelQuickSearch } from './travel-search';

export function HomePage() {
  const { data: f } = useApi(home.homeFeed);
  return (
    <>
      <HeroWeb />
      <HeroPhone />
      <Worlds worlds={f?.worlds} />

      <Section className="lg:pt-16">
        <SectionHeader eyebrow="My EDGE" lead="Your EDGE, " accent="at a glance" action={{ href: '/points/history', label: 'Points history' }} />
        <Glance />
      </Section>

      <Section tone="white">
        <SectionHeader eyebrow="Travel EDGE" lead="Your next trip sorted with " accent="Travel EDGE" sub="Flights and hotels with zero convenience fee. Pay with points, card, or both." action={{ href: '/trips', label: 'My trips' }} />
        <TravelQuickSearch />
        <div className="mt-6 grid gap-4 lg:mt-8 lg:grid-cols-2 lg:gap-5">{f ? f.travelPromos.map((p) => <PromoCard key={p.id} {...p} />) : [0, 1].map((i) => <SkeletonCard key={i} media={false} lines={4} className="h-[232px]" />)}</div>
        <div className="mt-10 lg:mt-14">
          <SubHeader title="Trending with EDGE members" action={{ href: '/travel', label: 'See all trips' }} />
          <Rail itemClassName="basis-[72%] sm:basis-[44%] lg:basis-[calc(25%-15px)]">
            {(f?.trending ?? []).map((d) => (
              <DestinationCard key={d.id} city={d.city} sub={d.sub} tag={d.tag} image={d.image} fromPoints={d.from.points} href={d.href} />
            ))}
          </Rail>
        </div>
      </Section>

      <Section>
        <div className="lg:hidden">
          <PhoneAhaTeaser />
        </div>
        <div className="max-lg:hidden">
          <AhaTeaser />
        </div>
      </Section>

      <Section tone="white">
        <Redeem feed={f} />
      </Section>

      <Section tone="lavender">
        <Transfer partners={f?.transferPartners} />
      </Section>

      <Section tone="white">
        <div className="mb-2 flex items-center gap-2">
          <img src="/EdgeRewards3.0/assets/brand/open_grab_deals.svg" alt="open Grab Deals" className="h-[17px]" />
        </div>
        <SectionHeader lead="Dil Se " accent="Deals" sub="Shop via Grab Deals with your Axis Bank Credit or Debit Card. Get cashback or 5X EDGE REWARD Points." action={{ href: '/deals', label: 'All deals' }} />
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">{(f?.dealPromos ?? []).map((p) => <PromoCard key={p.id} {...p} />)}</div>
        <div className="mt-10 lg:mt-14">
          <SubHeader title="Shop by brand" action={{ href: '/deals', label: 'All brands' }} />
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:justify-between lg:px-0">
            {(f?.dealBrands ?? []).map((b) => (
              <BrandBubble key={b.id} {...b} />
            ))}
          </div>
        </div>
        <div className="mt-10 lg:mt-14">
          <SubHeader title="Shop by category" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
            {(f?.dealCategories ?? []).map((c) => (
              <CategoryTile key={c.id} title={c.title} image={c.image} href={c.href} />
            ))}
          </div>
        </div>
      </Section>

      <Section>
        <SectionHeader eyebrow="Bill Pay & Subscriptions" lead="Bills and subscriptions, " accent="now rewarding" sub="Pay your credit card bill with points. Pay utilities and FASTag on BBPS. See every subscription in one place." />
        <BillsAndSubs feed={f} />
        <div className="mt-6 grid gap-4 lg:mt-8 lg:grid-cols-2 lg:gap-5">{(f?.morePromos ?? []).map((p, i) => <PromoCard key={p.id} {...p} tone={i === 0 ? 'blush' : 'lavender'} />)}</div>
      </Section>
    </>
  );
}

function SubHeader({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 lg:mb-5">
      <h3 className="t-h3 text-ink">{title}</h3>
      {action && <ArrowLink href={action.href} className="text-[14px]">{action.label}</ArrowLink>}
    </div>
  );
}

/* ---------------- Worlds ---------------- */
function Worlds({ worlds }: { worlds?: { id: string; title: string; sub: string; icon: string; href: string; badge: { label: string } | null }[] }) {
  const list = worlds ?? [];
  return (
    <div className="container-edge relative z-10 lg:-mt-20">
      <div className="mt-4 hidden rounded-xl border border-line bg-white shadow-raised lg:block">
        <div className="flex items-baseline gap-4 px-7 pt-6">
          <Title as="h2" size="h3" lead="Discover the EDGE World" className="!text-[22px]" />
          <p className="t-body-s text-ink-3">One login. One points balance. Everything you love.</p>
          <ArrowLink href="/deals" className="ml-auto text-[14px]">New deals every month</ArrowLink>
        </div>
        <div className="grid grid-cols-8 px-3 pb-3 pt-4">
          {(list.length ? list : Array.from({ length: 8 }, (_, i) => ({ id: String(i), title: '', sub: '', icon: '', href: '#', badge: null }))).map((w, i) => (
            <Link key={w.id} href={w.href} transitionTypes={['nav-forward']} className={cn('group relative flex flex-col items-center rounded-lg px-2 pb-4 pt-3 text-center transition hover:bg-lavender/60', i > 0 && 'before:absolute before:left-0 before:top-5 before:h-[calc(100%-40px)] before:w-px before:bg-line')}>
              {w.badge && <Badge tone="new" className="absolute right-3 top-2">New</Badge>}
              <span className="relative size-16 transition duration-300 group-hover:-translate-y-1 group-hover:scale-105">{w.icon && <Image src={w.icon} alt="" fill sizes="64px" loading="eager" />}</span>
              <span className="mt-3 text-[16px] font-bold text-ink">{w.title}</span>
              <span className="mt-0.5 t-caption text-ink-3">{w.sub}</span>
            </Link>
          ))}
        </div>
      </div>
      {/* phone: 4 × 2 grid */}
      <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4 md:grid-cols-8 md:gap-x-3 lg:hidden">
        {list.map((w) => (
          <Link key={w.id} href={w.href} className="flex flex-col items-center text-center active:scale-95">
            <span className="relative grid size-[68px] max-xs:size-[60px] place-items-center rounded-[20px] bg-white shadow-card ring-1 ring-line">
              <span className="relative size-11">
                <Image src={w.icon} alt="" fill sizes="44px" loading="eager" />
              </span>
              {w.badge && <Badge tone="new" className="absolute -right-1.5 -top-1.5 ring-2 ring-canvas">New</Badge>}
            </span>
            <span className="mt-1.5 text-[12.5px] font-semibold leading-tight text-ink">{w.title}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Phone AHA! teaser ---------------- */
function PhoneAhaTeaser() {
  return (
    <Link href="/aha?q=Plan%203%20nights%20in%20Goa%20for%20two" className="block overflow-hidden rounded-xl bg-[linear-gradient(135deg,#6E0F38,#97144D_60%,#C80F55)] p-5 text-white shadow-raised">
      <div className="flex items-center gap-3">
        <AhaOrb size={40} />
        <div>
          <p className="text-[18px] font-black italic">Ask AHA! It does the rest.</p>
          <p className="t-caption text-white/80">Plans, books and pays with the best mix of points and card.</p>
        </div>
      </div>
      <div className="mt-4 rounded-lg bg-white/12 p-3.5 ring-1 ring-white/20">
        <p className="t-caption text-white/80">“Plan 3 nights in Goa for two. Use up to 40,000 points.”</p>
        <p className="mt-2 flex items-center justify-between t-body-s font-bold">
          Flights + Cliffside Resort <span className="t-num">40,000 pts + ₹41,380</span>
        </p>
      </div>
      <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold">
        See the plan <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}

/* ---------------- Redeem ---------------- */
type Feed = NonNullable<ReturnType<typeof useApi<typeof home.homeFeed>>['data']>;

function Redeem({ feed }: { feed?: Feed }) {
  const wish = useWishlist();
  const [tab, setTab] = useState<'products' | 'vouchers' | 'partners'>('products');
  const add = useApiMutation(store.addToCart, {
    invalidates: [store.getCart],
    onSuccess: () => toast.success('Added to cart', { action: { label: 'View cart', onClick: () => (window.location.href = '/EdgeRewards3.0/cart') } }),
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <SectionHeader eyebrow="Redeem" lead="Redeem your points, " accent="your way" sub="Products delivered home, instant e-vouchers, or pay with points at a partner store." action={{ href: tab === 'products' ? '/store' : '/vouchers', label: 'Explore all' }} />
      <ChipRow className="mb-5 lg:mb-6">
        <Chip selected={tab === 'products'} onClick={() => setTab('products')} count={500}>
          Trending products
        </Chip>
        <Chip selected={tab === 'vouchers'} onClick={() => setTab('vouchers')} count={200}>
          Instant e-vouchers
        </Chip>
        <Chip selected={tab === 'partners'} onClick={() => setTab('partners')} count={15}>
          In-store partners
        </Chip>
      </ChipRow>
      {tab === 'products' && (
        <Rail itemClassName="basis-[58%] sm:basis-[36%] lg:basis-[calc(20%-16px)]">
          {(feed?.products ?? []).map((p) => (
            <ProductCard key={p.id} id={p.id} brand={p.brand} name={p.name} image={p.image} imageFit={p.imageFit} points={p.price.points} href={p.href} badge={p.badge} saved={wish.ids.has(p.id)} onToggleSave={() => wish.toggle({ id: p.id, name: p.name })} onAdd={() => add.mutate({ body: { productId: p.id, qty: 1 } })} />
          ))}
        </Rail>
      )}
      {tab === 'vouchers' && (
        <Rail itemClassName="basis-[58%] sm:basis-[36%] lg:basis-[calc(16.66%-17px)]">
          {(feed?.vouchers ?? []).map((v) => (
            <VoucherCard key={v.id} brand={v.brand} logo={v.logo} fromPoints={v.from.points} mode={v.mode} href={v.href} />
          ))}
        </Rail>
      )}
      {tab === 'partners' && (
        <>
          <Rail itemClassName="basis-[42%] sm:basis-[28%] lg:basis-[calc(16.66%-17px)]">
            {(feed?.partners ?? []).map((p) => (
              <PartnerCard key={p.id} {...p} />
            ))}
          </Rail>
          <p className="mt-4 t-body-s text-ink-3">Show your Axis Bank card at the counter and pay with points. No voucher needed.</p>
        </>
      )}
    </>
  );
}

/** In-store partner: the VoucherCard anatomy (brand tile on the soft field, name, what they sell). The tab already says
 *  "In-store", so the card doesn't repeat it. */
function PartnerCard({ name, logo, href, category }: Feed['partners'][number]) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised">
      <div className="grid aspect-[16/10] place-items-center bg-[radial-gradient(120%_90%_at_50%_20%,#fff,#F6F2F8)]">
        <BrandLogo src={logo} name={name} size={56} className="transition duration-300 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col border-t border-line px-4 py-3">
        <p className="truncate t-body font-bold leading-snug text-ink">{name}</p>
        <p className="truncate t-caption text-ink-3">{category}</p>
      </div>
    </Link>
  );
}

/* ---------------- Transfer ---------------- */
function Transfer({ partners }: { partners?: Feed['transferPartners'] }) {
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
      <div>
        <SectionHeader eyebrow="Points / Miles Transfer" lead="Turn points into " accent="miles" sub="Move your EDGE REWARD Points and EDGE Miles to airline and hotel loyalty programmes, at 1 : 2." className="mb-6" />
        <ol className="space-y-3">
          {['Pick an airline or hotel partner', 'Link your membership once', 'Confirm with OTP and track it live'].map((s, i) => (
            <li key={s} className="flex items-center gap-3 t-body text-ink">
              <span className="grid size-7 place-items-center rounded-full bg-burgundy text-[13px] font-bold text-white">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <Button href="/miles" className="mt-7" trailing={<ArrowRight className="size-4" />}>
          Start a transfer
        </Button>
      </div>
      <Card className="p-4 lg:p-6">
        <div className="mb-4 flex items-center justify-between">
          <p className="t-eyebrow text-ink-3">Partners</p>
          <Badge tone="brand">1 EDGE Mile = 2 partner miles</Badge>
        </div>
        {/* One divided list of partners; the 1 : 2 rate is said once, in the badge above */}
        <div className="-mx-4 divide-y divide-line border-t border-line sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-x-6 sm:divide-y-0 sm:border-t-0 lg:-mx-0">
          {(partners ?? []).map((p) => (
            <Link key={p.id} href={p.href} className="group flex min-h-16 items-center gap-3.5 px-4 py-2.5 transition hover:bg-canvas/70 sm:rounded-lg sm:px-2">
              <BrandLogo src={p.logo} name={p.name} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate t-body font-bold text-ink">{p.name}</span>
                <span className="block t-caption text-ink-3">{p.kind === 'airline' ? 'Airline' : 'Hotel'} miles</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-burgundy" aria-hidden />
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}

/* ---------------- Bills & subscriptions ---------------- */
function BillsAndSubs({ feed }: { feed?: Feed }) {
  const b = feed?.bills;
  const s = feed?.subscriptions;
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
      <Card className="flex flex-col overflow-hidden">
        <div className="flex items-end justify-between gap-4 px-5 pb-4 pt-5 lg:px-6 lg:pt-6">
          <div>
            <p className="t-eyebrow text-ink-3">Due this month</p>
            <p className="mt-1 t-num text-[32px] font-bold leading-none text-ink">{b ? fmtINR(b.dueTotalInr) : '—'}</p>
          </div>
          <Badge tone="brand">{b?.items.length ?? 0} billers</Badge>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {(b?.items ?? []).map((x) => (
            <li key={x.id}>
              <Link href={x.href} className="flex min-h-[68px] items-center gap-3.5 px-5 py-3 transition hover:bg-canvas/70 lg:px-6">
                <IconTile name={x.icon} tone={x.state === 'low' ? 'warning' : x.id.startsWith('card') ? 'burgundy' : 'blush'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate t-body font-bold text-ink">{x.name}</span>
                  <span className="block truncate t-body-s text-ink-2">
                    {x.state === 'low' ? <span className="font-semibold text-warning">Low balance</span> : x.state === 'autopay' ? `Autopay ${fmtDayMonth(x.dueOn)}` : `Due ${fmtDayMonth(x.dueOn)}`}
                    <span className="max-sm:hidden"> · {x.sub}</span>
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="t-num t-body font-bold text-ink">{fmtINR(x.amountInr)}</span>
                  {x.state === 'autopay' && <span className="t-caption font-semibold text-success">Autopay on</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-4 border-t border-line px-5 py-4 lg:px-6">
          <p className="t-body-s text-ink-2">Pay with points, card or both. Earn on every bill.</p>
          <Button href="/bills" size="md">
            Pay bills
          </Button>
        </div>
      </Card>
      <Card className="flex flex-col overflow-hidden">
        <div className="flex items-end justify-between gap-4 px-5 pb-4 pt-5 lg:px-6 lg:pt-6">
          <div>
            <p className="t-eyebrow text-ink-3">Subscriptions</p>
            <p className="mt-1 text-[32px] font-bold leading-none text-ink">
              <span className="t-num">{s ? fmtINR(s.monthlyInr) : '—'}</span>
              <span className="ml-1 t-body font-semibold text-ink-3">/ month</span>
            </p>
          </div>
          <Badge tone="success">{s?.items.length ?? 0} active</Badge>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {(s?.items ?? []).map((x) => (
            <li key={x.id}>
              <Link href={x.href} className="flex min-h-[68px] items-center gap-3.5 px-5 py-3 transition hover:bg-canvas/70 lg:px-6">
                <BrandLogo src={x.logo} name={x.name} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate t-body font-bold text-ink">{x.name}</span>
                  <span className="block t-body-s text-ink-2">Renews {fmtDayAuto(x.renewsOn)}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="t-num t-body font-bold text-ink">{fmtINR(x.amountInr)}</span>
                  <span className="t-caption text-ink-3">a month</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {s?.insight && <AhaTip className="m-4 mt-auto lg:m-5" action={{ label: 'Review', href: s.insight.href }}>{s.insight.text}</AhaTip>}
      </Card>
    </div>
  );
}

