'use client';

import Link from 'next/link';
import {
  ArrowRight, Backpack, Bike, Brush, Camera, Coffee, CookingPot, Droplets, Dumbbell, Footprints, Gem, Gift, Headphones, Lamp, Luggage, Plane, Puzzle, Scissors, ShoppingBag, Smartphone, Sparkles, SprayCan, ToyBrick, Trophy, Tv, Watch,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { store } from '@edge/api';
import { brandParam, CASHBACK_CAP_INR, CASHBACK_MIN_INR, CASHBACK_PERCENT, EMI_MIN_INR, fmtINR, fmtNum } from '@edge/core';
import { cn } from '@/lib/cn';
import { Coin, PlayPause, Rail, Section, SectionHeader, Skeleton } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { SplitPriceInline } from '@/components/commerce/price';
import { StoreImage } from './media';
import { nbName } from './text';

type Img = store.ProductSummary['image'];

/* ---------------- Art: a product photo on a white disc, or bold line art until the photo arrives ---------------- */
const ICONS: Record<string, LucideIcon> = {
  phones: Smartphone, audio: Headphones, wearables: Watch, 'tv-gaming': Tv, cameras: Camera, appliances: Coffee, cookware: CookingPot, decor: Lamp, watches: Watch, footwear: Footprints, bags: ShoppingBag, accessories: Gem,
  fragrance: SprayCan, grooming: Scissors, skincare: Droplets, makeup: Brush, luggage: Luggage, backpacks: Backpack, 'accessories-travel': Plane, toys: ToyBrick, learning: Puzzle, 'ride-ons': Bike, fitness: Dumbbell, sports: Trophy, outdoor: Bike, gifts: Gift,
};
const awaiting = (src: string) => src.match(/\/awaiting\/([a-z-]+)\.png$/)?.[1];

export function Art({ image, dark, sizes, className, priority }: { image: Img; dark?: boolean; sizes: string; className?: string; priority?: boolean }) {
  const sub = awaiting(image.src);
  if (!sub)
    return (
      <span className={cn('absolute block overflow-hidden rounded-full bg-white shadow-[0_24px_60px_-24px_rgb(74_10_38/.55)]', className)}>
        <StoreImage src={image.src} alt="" fit={image.fit} sizes={sizes} priority={priority} className={cn('h-full !bg-white', image.fit !== 'cover' && '[&>img]:p-[15%] [&>img]:object-contain')} />
      </span>
    );
  const Icon = ICONS[sub] ?? Sparkles;
  return (
    <span className={cn('absolute grid place-items-center rounded-full', dark ? 'bg-[radial-gradient(circle_at_32%_26%,#E8447F_0%,#C80F55_42%,#7A0E3C_100%)] text-white' : 'bg-[radial-gradient(circle_at_32%_26%,#ffffff_0%,#F8DCE7_55%,#E8D6F2_100%)] text-burgundy', 'shadow-[0_24px_60px_-24px_rgb(74_10_38/.55)]', className)}>
      <Icon className="size-[48%]" strokeWidth={1.25} />
    </span>
  );
}

const DARK = 'bg-[linear-gradient(125deg,#4A0A26_0%,#97144D_58%,#C80F55_100%)] text-white';
const TONES = {
  burgundy: DARK,
  plum: 'bg-[linear-gradient(150deg,#2E0618_0%,#6B0F38_100%)] text-white',
  pink: 'bg-[linear-gradient(130deg,#C80F55_0%,#E8447F_100%)] text-white',
  lavender: 'bg-[linear-gradient(125deg,#F4EBF9_0%,#E0C9EE_100%)] text-ink',
  blush: 'bg-[linear-gradient(125deg,#FCEFF4_0%,#F5CEDD_100%)] text-ink',
} as const;
export type Tone = keyof typeof TONES;
const isDark = (t: Tone) => t === 'burgundy' || t === 'plum' || t === 'pink';

function Rings({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn('pointer-events-none absolute', className)}>
      <span className={cn('absolute -inset-[14%] rounded-full border-2', dark ? 'border-white/15' : 'border-burgundy/10')} />
      <span className={cn('absolute -inset-[34%] rounded-full border', dark ? 'border-white/15' : 'border-burgundy/10')} />
    </span>
  );
}

/* ---------------- Ticker ---------------- */
export function Ticker() {
  const [playing, setPlaying] = useState(true);
  const lines = ['Free delivery on every order', `${CASHBACK_PERCENT}% cashback on a cash part of ${fmtINR(CASHBACK_MIN_INR)} or more, up to ${fmtINR(CASHBACK_CAP_INR)}`, 'One balance, every brand', `EMI on a cash part of ${fmtINR(EMI_MIN_INR)} or more`, 'A new pick every day'];
  return (
    <div className="relative">
      <div className="overflow-hidden bg-[linear-gradient(90deg,#4A0A26,#97144D_50%,#C80F55)] text-white">
        <Marquee seconds={38} playing={playing} wrap>
          {lines.map((l, i) => (
            <span key={l} className={cn('flex h-10 items-center whitespace-nowrap text-[13px] font-bold lg:text-[14px]', i > 0 && 'max-md:motion-reduce:hidden')}>
              <Sparkles className="mx-5 size-3.5 motion-reduce:mx-3 opacity-80" aria-hidden /> {l}
            </span>
          ))}
        </Marquee>
      </div>
      {/* the words fade out before the button */}
      <span aria-hidden className="absolute inset-y-0 right-0 w-28 bg-[linear-gradient(90deg,transparent,#C80F55_50%)] motion-reduce:hidden max-lg:hidden" />
      <PlayPause onDark playing={playing} onToggle={() => setPlaying(!playing)} what="offers" className="absolute right-1 top-1/2 -translate-y-1/2 motion-reduce:hidden lg:right-4" />
    </div>
  );
}

/** Moves on its own, stops under the pointer or keyboard focus, and stands still for people who ask for less motion. */
/** With motion turned off, a strip of links scrolls sideways; `wrap` lays a strip of plain words over several lines instead, as nothing in it takes keyboard focus. */
function Marquee({ children, seconds, reverse, playing, wrap }: { children: ReactNode; seconds: number; reverse?: boolean; playing: boolean; wrap?: boolean }) {
  return (
    <div className={cn('group/m flex w-max motion-reduce:w-auto', !wrap && 'motion-reduce:overflow-x-auto')}>
      {[0, 1].map((k) => (
        <div key={k} aria-hidden={k === 1} inert={k === 1} style={{ animationDuration: `${seconds}s`, animationDirection: reverse ? 'reverse' : undefined }} className={cn('flex min-w-[100vw] shrink-0 justify-around motion-reduce:min-w-0 animate-[store-marquee_linear_infinite] group-focus-within/m:[animation-play-state:paused] group-hover/m:[animation-play-state:paused] motion-reduce:animate-none', wrap && 'motion-reduce:w-full motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:justify-center max-lg:motion-reduce:[&>*:nth-child(n+3)]:hidden', !playing && '[animation-play-state:paused]', k === 1 && 'motion-reduce:hidden')}>
          {children}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Beside the hero: today's pick and little luxuries ---------------- */
export function SideBanners({ daily }: { daily?: store.StoreHome['daily'] }) {
  if (!daily) return <Skeleton className="h-full min-h-[190px] w-full rounded-xl" />;
  const p = daily.product;
  return (
    <div className="grid h-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-2 lg:gap-5">
      <Link href={p.href} transitionTypes={['nav-forward']} className={cn('group relative block min-h-[184px] overflow-hidden rounded-xl p-5 shadow-card', TONES.plum)}>
        <span className="relative z-10 flex h-full max-w-[56%] flex-col">
          <span className="t-eyebrow text-white/80">Pick of the day</span>
          <span className="mt-1.5 line-clamp-2 text-[19px] font-black italic leading-6">{nbName(p.name.split(/,| wireless| with| cabin/)[0]!)}</span>
          <SplitPriceInline points={p.price.points} className="mt-1.5 block text-[14px] font-bold leading-5 text-white" />
          <span className="mt-auto pt-3">
            <Countdown to={daily.endsAt} />
          </span>
        </span>
        <span aria-hidden className="absolute right-2 top-1/2 size-[152px] -translate-y-1/2 max-[389px]:size-[116px] transition duration-500 group-hover:scale-[1.06]">
          <Rings dark className="inset-0" />
          <Art image={p.image} dark sizes="152px" className="inset-0" />
        </span>
      </Link>
      <Link href="/store/c/all?max=10000&sort=points_desc" transitionTypes={['nav-forward']} className={cn('group relative block min-h-[184px] overflow-hidden rounded-xl p-5 shadow-card', TONES.pink)}>
        <span className="relative z-10 flex h-full flex-col">
          <span className="t-eyebrow text-white">Little luxuries</span>
          <span className="mt-1 text-[22px] font-light leading-7">Treats under</span>
          <span className="text-[52px] font-black italic leading-[54px] tracking-[-0.03em] t-num">10,000<span className="ml-1.5 text-[20px] tracking-normal">pts</span></span>
          <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[15px] font-bold">
            Shop now <ArrowRight className="size-4 transition group-hover:translate-x-1" />
          </span>
        </span>
        <span aria-hidden className="absolute -bottom-14 -right-12 size-[190px] max-[359px]:-right-16">
          <Rings dark className="inset-0" />
          <Gift className="absolute inset-0 m-auto size-[104px] max-[359px]:size-[76px] -rotate-12 text-white/90 transition duration-500 group-hover:rotate-0" strokeWidth={1.25} />
        </span>
      </Link>
    </div>
  );
}

function Countdown({ to }: { to: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.floor((new Date(to).getTime() - Date.now()) / 1000)));
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [to]);
  const parts = left === null ? ['--', '--', '--'] : [left / 3600, (left % 3600) / 60, left % 60].map((n) => String(Math.floor(n)).padStart(2, '0'));
  return (
    <span className="block">
      <span className="block t-micro text-white/80">Next pick in</span>
      <span role="timer" aria-live="off" className="mt-1 flex gap-1.5">
        {parts.map((x, i) => (
          <span key={i} className="grid h-8 min-w-9 place-items-center rounded-sm bg-white/15 px-1.5 text-[15px] font-bold t-num">
            {x}
          </span>
        ))}
      </span>
    </span>
  );
}

/* ---------------- Shop by points ---------------- */
const STEPS: { big: string; small: string; href: string; tone: Tone }[] = [
  { big: '2,500', small: 'Quick treats', href: '/store/c/all?max=2500&sort=points_desc', tone: 'blush' },
  { big: '10,000', small: 'Everyday joys', href: '/store/c/all?max=10000&sort=points_desc', tone: 'lavender' },
  { big: '25,000', small: 'Smart upgrades', href: '/store/c/all?max=25000&sort=points_desc', tone: 'pink' },
  { big: '50,000', small: 'Worth the wait', href: '/store/c/all?max=50000&sort=points_desc', tone: 'burgundy' },
];
export function PointsShops() {
  return (
    <Section className="!pb-0">
      <SectionHeader lead="Shop by " accent="points" size="h2" />
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {STEPS.map((s) => (
          <li key={s.big}>
            <PointsTile big={s.big} small={s.small} href={s.href} tone={s.tone} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function PointsTile({ big, small, href, tone, word = 'Under', className }: { big: string; small: string; href: string; tone: Tone; word?: string; className?: string }) {
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('group relative block h-[148px] overflow-hidden rounded-xl p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-raised lg:h-[190px] lg:p-6', TONES[tone], className)}>
      <Rings dark={isDark(tone)} className="-bottom-16 -right-16 size-[150px]" />
      <span className="relative flex h-full flex-col">
        <span className="flex items-center gap-2 text-[14px] font-semibold">
          <Coin size={20} /> {word}
        </span>
        <span className={cn('mt-1 text-[36px] font-black italic leading-10 tracking-[-0.03em] t-num whitespace-nowrap max-[359px]:text-[29px] lg:text-[54px] lg:leading-[58px]', !isDark(tone) && 'text-burgundy')}>{big}</span>
        <span className="mt-auto flex items-center justify-between gap-2 text-[14px] font-bold">
          {small} <ArrowRight className="size-4 shrink-0 transition group-hover:translate-x-1" />
        </span>
      </span>
    </Link>
  );
}

/* ---------------- Banner wall ---------------- */
const WALL: { tone: Tone; span: string; big?: boolean }[] = [
  { tone: 'burgundy', span: 'col-span-2 lg:row-span-2', big: true },
  { tone: 'lavender', span: 'lg:col-span-1' },
  { tone: 'blush', span: 'lg:col-span-1' },
  { tone: 'pink', span: 'col-span-2' },
  { tone: 'blush', span: '' },
  { tone: 'plum', span: 'max-lg:order-1' },
  { tone: 'lavender', span: 'max-lg:order-1' },
  { tone: 'burgundy', span: '' },
];
export function BannerWall({ tiles }: { tiles?: store.StoreHome['tiles'] }) {
  return (
    <Section className="!pb-0">
      <SectionHeader lead="So much " accent="to love" size="h2" />
      <div className="grid auto-rows-[176px] grid-cols-2 gap-3 lg:auto-rows-[220px] lg:grid-cols-4 lg:gap-5">
        {WALL.map((w, i) => {
          const t = tiles?.[i];
          if (!t) return tiles ? null : <Skeleton key={i} className={cn('h-full w-full rounded-xl', w.span)} />;
          const dark = isDark(w.tone);
          const wide = w.span.includes('col-span-2');
          return (
            <Link key={t.id} href={t.href} transitionTypes={['nav-forward']} className={cn('group relative block overflow-hidden rounded-xl p-4 shadow-card transition duration-300 hover:shadow-raised max-[359px]:p-3 lg:p-6', TONES[w.tone], w.span)}>
              <span aria-hidden className={cn('absolute transition duration-500 group-hover:scale-[1.07]', w.big ? 'bottom-3 right-3 size-[148px] lg:bottom-7 lg:right-7 lg:size-[320px]' : wide ? 'right-3 top-1/2 size-[144px] -translate-y-1/2 lg:right-5 lg:size-[184px]' : 'bottom-2.5 right-2.5 size-[88px] max-[359px]:size-[56px] lg:bottom-4 lg:right-4 lg:size-[136px]')}>
                <Rings dark={dark} className="inset-0" />
                <Art image={t.image} dark={dark} sizes={w.big ? '(min-width:1024px) 330px, 150px' : wide ? '(min-width:1024px) 196px, 156px' : '(min-width:1024px) 148px, 104px'} className="inset-0" />
              </span>
              <span className={cn('relative z-10 flex h-full flex-col', wide ? 'max-w-[60%]' : '')}>
                <span className={cn('font-black italic tracking-[-0.02em]', w.big ? 'text-[28px] leading-8 lg:text-[52px] lg:leading-[54px]' : 'text-[19px] leading-6 lg:text-[26px] lg:leading-[30px]')}>{t.name}</span>
                <span className={cn('mt-auto text-[13px] font-semibold leading-4', !wide && 'max-w-[52%]', w.big && 'lg:text-[17px] lg:leading-6')}>
                  From <span className="whitespace-nowrap font-black">{fmtNum(t.fromPoints)} pts</span>
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </Section>
  );
}

/* ---------------- Top 10: big numerals ---------------- */
export function TopTen({ items, card }: { items?: store.ProductSummary[]; card: (p: store.ProductSummary) => ReactNode }) {
  return (
    <Section tone="white" className="mt-10 overflow-hidden lg:mt-12">
      <SectionHeader lead="Our " accent="Top 10 picks" size="h2" action={{ href: '/store/c/all', label: 'See all' }} />
      <Rail itemClassName="basis-[64%] sm:basis-[40%] lg:basis-[calc(25%-15px)] wide:basis-[calc(20%-16px)]">
        {items
          ? items.slice(0, 10).map((p, i) => (
              <div key={p.id} className="relative h-full pl-14 lg:pl-[84px]">
                <span aria-hidden className={cn('absolute bottom-3 left-0 select-none font-black italic leading-none tracking-[-0.08em] text-transparent [-webkit-text-stroke:2px_#97144D]', i === 9 ? 'text-[76px] lg:text-[108px]' : 'text-[108px] lg:text-[156px]')}>
                  {i + 1}
                </span>
                <span className="sr-only">Number {i + 1}</span>
                <div className="relative h-full">{card(p)}</div>
              </div>
            ))
          : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[340px] w-full rounded-lg" />)}
      </Rail>
    </Section>
  );
}

/* ---------------- Aisles: a tall banner column beside its products ---------------- */
const AISLE_TONES: Tone[] = ['burgundy', 'lavender', 'pink', 'blush', 'plum', 'lavender'];
export function Aisle({ lead, accent, image, href, cta, links, items, index, tone: from = index, card, className = '!pb-0' }: { lead: string; accent: string; image: Img; href: string; cta: string; links: { id: string; name: string; href: string }[]; items: store.ProductSummary[]; index: number; /** which colour it starts from */ tone?: number; card: (p: store.ProductSummary) => ReactNode; className?: string }) {
  const tone = AISLE_TONES[from % AISLE_TONES.length]!;
  const dark = isDark(tone);
  return (
    <Section className={className}>
      <div className={cn('grid gap-4 lg:gap-5', index % 2 ? 'lg:grid-cols-[minmax(0,1fr)_300px]' : 'lg:grid-cols-[300px_minmax(0,1fr)]')}>
        <div className={cn('relative flex min-h-[208px] flex-col overflow-hidden rounded-xl p-5 shadow-card lg:p-7', TONES[tone], index % 2 === 1 && 'lg:order-2')}>
          <span aria-hidden className="absolute bottom-4 right-4 size-[144px] lg:bottom-6 lg:right-6 lg:size-[204px]">
            <Rings dark={dark} className="inset-0" />
            <Art image={image} dark={dark} sizes="(min-width:1024px) 204px, 144px" className="inset-0" />
          </span>
          <div className="relative z-10 max-lg:max-w-[56%]">
            <h2 className="text-[28px] font-light leading-8 tracking-[-0.015em] lg:text-[38px] lg:leading-[42px]">
              {lead}
              <span className={cn('font-black italic lg:block', !dark && 'text-burgundy')}>{accent}</span>
            </h2>
            <Link href={href} transitionTypes={['nav-forward']} className={cn('mt-4 inline-flex h-11 items-center gap-2 rounded-md px-4 text-[14px] font-bold transition active:scale-[.97]', dark ? 'bg-white text-burgundy hover:bg-blush' : 'bg-cta text-white hover:bg-burgundy')}>
              {cta} <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <div className="min-w-0">
          {links.length > 1 && (
            <ul className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:mb-4 lg:px-0">
              {links.map((s) => (
                <li key={s.id} className="shrink-0">
                  <QuietLink href={s.href} transitionTypes={['nav-forward']} className="flex h-11 items-center rounded-full bg-white px-4 text-[14px] lg:h-9 font-semibold text-ink-2 ring-1 ring-inset ring-line-strong transition hover:text-burgundy hover:ring-burgundy">
                    {s.name}
                  </QuietLink>
                </li>
              ))}
            </ul>
          )}
          <Rail tight itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(25%-15px)] wide:basis-[calc(20%-16px)]">{items.map((p) => card(p)).filter(Boolean)}</Rail>
        </div>
      </div>
    </Section>
  );
}

/* ---------------- Brand wall ---------------- */
export function BrandWall({ brands }: { brands?: store.StoreHome['brands'] }) {
  const [playing, setPlaying] = useState(true);
  if (!brands) return null;
  const rows = [0, 1, 2].map((r) => brands.filter((_, i) => i % 3 === r));
  return (
    <section aria-labelledby="brand-wall" className={cn('relative mt-10 overflow-hidden py-12 lg:mt-12', TONES.burgundy)}>
      <div className="container-edge mb-7 lg:mb-6 lg:flex lg:items-center lg:justify-between">
        <h2 id="brand-wall" className="text-[30px] font-light leading-9 tracking-[-0.015em] lg:text-[32px] lg:leading-[38px]">
          Brands you <span className="font-black italic">already love</span>
        </h2>
        <div className="mt-3 flex items-center justify-between lg:mt-0 lg:gap-4">
          <Link href="/store/brands" transitionTypes={['nav-forward']} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold hover:underline">
            All brands <ArrowRight className="size-4" />
          </Link>
          <PlayPause onDark playing={playing} onToggle={() => setPlaying(!playing)} what="brands" className="-mr-2 motion-reduce:hidden" />
        </div>
      </div>
      <div className="space-y-3">
        {rows.map((row, r) => (
          <Marquee key={r} seconds={52 + r * 9} reverse={r === 1} playing={playing}>
            {row.map((b) => (
              <QuietLink key={b.name} href={`/store/c/all?brands=${brandParam(b.name)}`} transitionTypes={['nav-forward']} className="mr-3 flex h-14 items-center gap-2.5 whitespace-nowrap rounded-full bg-white/10 px-6 text-[18px] font-black ring-1 ring-inset ring-white/20 transition hover:bg-white hover:text-burgundy focus-visible:bg-white focus-visible:text-burgundy lg:mr-3 lg:h-14 lg:px-7 lg:text-[20px]">
                {b.name}
              </QuietLink>
            ))}
          </Marquee>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Two wide banners: points + cash, gift ideas ---------------- */
export function WideBanners() {
  return (
    <div className="grid gap-3 lg:grid-cols-2 lg:gap-5">
      <Wide tone="burgundy" lead="Short on points? " accent="Go for it anyway" cta="Shop big wishes" href="/store/c/all?min=50000">
        <span className="absolute right-6 top-1/2 grid size-[104px] -translate-y-1/2 place-items-center lg:right-12 lg:size-[170px]">
          <Rings dark className="inset-0" />
          <Coin size={104} />
        </span>
      </Wide>
      <Wide tone="lavender" lead="Someone’s birthday? " accent="We wrap it free" cta="Shop gift ideas" href="/store/c/all?q=gift%20ideas">
        <span className="absolute -right-4 top-1/2 size-[120px] -translate-y-1/2 lg:right-8 lg:size-[180px]">
          <Rings className="inset-0" />
          <Gift className="absolute inset-0 m-auto size-[54%] -rotate-12 text-burgundy transition duration-500 group-hover:rotate-0" strokeWidth={1.25} />
        </span>
      </Wide>
    </div>
  );
}

function Wide({ tone, lead, accent, cta, href, children }: { tone: Tone; lead: string; accent: string; cta: string; href: string; children: ReactNode }) {
  const dark = isDark(tone);
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('group relative block min-h-[230px] overflow-hidden rounded-xl p-5 shadow-card transition duration-300 hover:shadow-raised lg:min-h-[280px] lg:p-9', TONES[tone])}>
      <span aria-hidden>{children}</span>
      <span className="relative z-10 flex h-full max-w-[64%] flex-col items-start">
        <span className="block text-[24px] font-light leading-7 tracking-[-0.015em] lg:text-[36px] lg:leading-10">
          {lead}
          <span className={cn('block font-black italic', !dark && 'text-burgundy')}>{accent}</span>
        </span>
        <span className={cn('mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold', !dark && 'text-burgundy')}>
          {cta} <ArrowRight className="size-4 transition group-hover:translate-x-1" />
        </span>
      </span>
    </Link>
  );
}
