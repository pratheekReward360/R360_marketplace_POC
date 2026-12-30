'use client';

import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowRight, CreditCard, Percent, Plus, TicketPercent } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { store } from '@edge/api';
import { CASHBACK_CAP_INR, CASHBACK_MIN_INR, CASHBACK_PERCENT, EMI_MONTHS, fmtINR } from '@edge/core';
import { cn } from '@/lib/cn';
import { Card, PlayPause, Rail, Section, SectionHeader, Skeleton, useAutoplay } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { BannerPrice } from '@/components/commerce/price';
import { useAddToCart } from './hooks';
import { StoreImage } from './media';
import { Art } from './showcase';
import { nbName } from './text';

/* ---------------- Banners ---------------- */
const TONE = {
  burgundy: { bg: 'bg-[linear-gradient(115deg,#4A0A26_0%,#97144D_55%,#C80F55_100%)]', eyebrow: 'text-white/80', lead: 'text-white', accent: 'text-white', body: 'text-white/85', price: 'text-white', sub: 'text-white/75', cta: 'bg-white text-burgundy hover:bg-blush', ring: 'border-white/15' },
  lavender: { bg: 'bg-[linear-gradient(115deg,#F4EBF9_0%,#E8D6F2_100%)]', eyebrow: 'text-burgundy', lead: 'text-ink', accent: 'text-burgundy', body: 'text-ink-2', price: 'text-ink', sub: 'text-ink-2', cta: 'bg-cta text-white hover:bg-burgundy', ring: 'border-burgundy/10' },
  blush: { bg: 'bg-[linear-gradient(115deg,#FCEFF4_0%,#F8DCE7_100%)]', eyebrow: 'text-burgundy', lead: 'text-ink', accent: 'text-burgundy', body: 'text-ink-2', price: 'text-ink', sub: 'text-ink-2', cta: 'bg-cta text-white hover:bg-burgundy', ring: 'border-burgundy/10' },
} as const;

/** `compact` is the shorter banner on a department page. */
export function StoreBanners({ banners, compact }: { banners?: store.StoreBanner[]; compact?: boolean }) {
  const [ref, api] = useEmblaCarousel({ loop: true });
  const cart = useAddToCart();
  const [index, setIndex] = useState(0);
  const { playing, moving, toggle, hold } = useAutoplay();
  const sync = useCallback(() => api && setIndex(api.selectedScrollSnap()), [api]);
  useEffect(() => {
    if (!api) return;
    api.on('select', sync).on('reInit', sync);
    return () => void api.off('select', sync).off('reInit', sync);
  }, [api, sync]);
  useEffect(() => {
    if (!api || !moving) return;
    const t = setInterval(() => api.scrollNext(), 7000);
    return () => clearInterval(t);
  }, [api, moving, index]);

  if (!banners) return <Skeleton className={cn('w-full rounded-xl', compact ? 'h-[300px] md:h-[340px]' : 'h-[360px] md:h-[420px]')} />;
  return (
    <section aria-roledescription="carousel" aria-label="Featured">
      <div ref={ref} {...hold} className="overflow-hidden rounded-xl shadow-card">
        <div className="flex touch-pan-y">
          {banners.map((b, i) => {
            const t = TONE[b.tone];
            return (
              <div key={b.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${banners.length}`} inert={i !== index} className={cn('relative min-w-0 shrink-0 grow-0 basis-full overflow-hidden', t.bg)}>
                <div className={cn('relative z-10 flex flex-col px-5 pt-6 md:w-[60%] md:justify-center md:px-12 lg:max-xl:px-9 md:pt-0', compact ? 'h-[300px] md:h-[340px]' : 'h-[360px] md:h-[420px]')}>
                  <h2 className={cn('font-light tracking-[-0.015em]', compact ? 'text-[26px] leading-[30px] md:text-[38px] md:leading-[42px]' : 'mt-2.5 text-[30px] leading-[34px] md:text-[46px] md:leading-[50px]', t.lead)}>
                    {b.lead}
                    <span className={cn('font-black italic md:block', t.accent)}>{nbName(b.accent)}</span>
                  </h2>
                  <div className="mt-4 md:mt-6 md:flex md:items-center md:gap-5 lg:max-xl:flex-col lg:max-xl:items-start lg:max-xl:gap-4">
                    <Link href={b.href} transitionTypes={['nav-forward']} className={cn('inline-flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-md px-5 text-[15px] font-bold transition active:scale-[.97]', t.cta)}>
                      {b.cta} <ArrowRight className="size-4" />
                    </Link>
                    <Link href={b.product.href} transitionTypes={['nav-forward']} className={cn('block min-w-0 hover:underline max-md:absolute max-md:bottom-5 max-md:left-5 max-md:max-w-[42%]', t.sub)}>
                      <span className="line-clamp-3 t-micro md:line-clamp-1 md:t-caption">{nbName(b.product.name.split(',')[0]!)}</span>
<BannerPrice points={b.product.price.points} className={cn('mt-1 block whitespace-normal text-[15px] font-bold leading-5 md:mt-0 md:text-[17px] md:leading-6', t.price)} subClassName={t.sub} />
                    </Link>
                    {!b.product.requiresChoice && (
                      <button type="button" onClick={() => cart.add({ productId: b.product.id, name: b.product.name })} disabled={cart.pendingId === b.product.id} aria-label={`Add ${b.product.name} to cart`} className={cn('hidden size-12 shrink-0 place-items-center rounded-full align-top transition active:scale-90 disabled:opacity-50 xl:grid', t.cta)}>
                        <Plus className="size-5" />
                      </button>
                    )}
                  </div>
                </div>
                {/* Photos: right half on web, lower right on phone */}
                <div aria-hidden className={cn('absolute bottom-4 right-3 md:bottom-auto md:right-[8%] md:top-1/2 md:-translate-y-1/2', compact ? 'size-[136px] max-[359px]:size-[108px] md:size-[248px] lg:max-xl:size-[210px]' : 'size-[164px] max-[359px]:size-[128px] md:size-[290px] lg:max-xl:size-[240px]')}>
                  <span className={cn('absolute -inset-10 rounded-full border-2', t.ring)} />
                  <span className={cn('absolute -inset-24 rounded-full border', t.ring)} />
                  <Art dark={b.tone === 'burgundy'} priority={i === 0} image={b.images[0]!} sizes={compact ? '(min-width:768px) 248px, 136px' : '(min-width:768px) 290px, 164px'} className="inset-0" />
                  {b.images[1] && <Art dark={b.tone === 'burgundy'} image={b.images[1]} sizes="104px" className="-left-[34px] -bottom-7 size-[104px] max-md:hidden lg:max-xl:hidden" />}
                  {b.images[2] && <Art dark={b.tone === 'burgundy'} image={b.images[2]} sizes="96px" className="-right-[56px] -top-2 size-[96px] max-md:hidden" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex justify-center">
        {banners.map((b, i) => (
          <button key={b.id} type="button" aria-label={`Show banner ${i + 1}`} aria-current={i === index} onClick={() => api?.scrollTo(i)} className="grid h-11 min-w-11 place-items-center lg:min-w-8">
            <span className={cn('block h-1.5 rounded-full transition-all', i === index ? 'w-8 bg-burgundy' : 'w-1.5 bg-line-strong')} />
          </button>
        ))}
        <PlayPause playing={playing} onToggle={toggle} what="banners" />
      </div>
    </section>
  );
}

/* ---------------- Offers ---------------- */
export function OfferStrip() {
  return (
    <ul className="grid gap-3 lg:grid-cols-3 lg:gap-5">
      <Offer icon={<Percent />} title={`${CASHBACK_PERCENT}% cashback by card, up to ${fmtINR(CASHBACK_CAP_INR)}, on ${fmtINR(CASHBACK_MIN_INR)} or more`} />
      <Offer icon={<TicketPercent />} title="Best coupon added for you" />
      <Offer icon={<CreditCard />} title={`${EMI_MONTHS[0]} to ${EMI_MONTHS.at(-1)} month EMI`} />
    </ul>
  );
}

function Offer({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <li>
      <Card className="flex h-full items-center gap-4 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush text-burgundy [&_svg]:size-5">{icon}</span>
        <span className="t-body font-bold text-ink">{title}</span>
      </Card>
    </li>
  );
}

/* ---------------- Shop by idea: four small tiles in a card ---------------- */
const IDEAS: { id: string; title: string }[] = [
  { id: 'mobile', title: 'Stay connected' },
  { id: 'electronics', title: 'Tech for every day' },
  { id: 'home-kitchen', title: 'Upgrade your home' },
  { id: 'beauty-wellness', title: 'Take care of you' },
  { id: 'kids', title: 'Play and create' },
  { id: 'sports-fitness', title: 'Get out and move' },
  { id: 'large-appliances', title: 'Lighten the housework' },
];

export function IdeaCards({ categories }: { categories?: store.StoreCategory[] }) {
  const list = IDEAS.map((x) => ({ ...x, cat: categories?.find((c) => c.id === x.id) })).filter((x) => !categories || (x.cat && x.cat.subs.length >= 4));
  return (
    <Section tone="white" >
      <SectionHeader lead="Shop by " accent="what you need" size="h2" />
      <Rail itemClassName="basis-[84%] sm:basis-[46%] lg:basis-[calc(25%-15px)] wide:basis-[calc(20%-16px)]">
        {list.map(({ id, title, cat }) => (
          <Card key={id} className="flex h-full flex-col p-4 lg:p-5">
            <h3 className="t-h4 text-ink">{title}</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
              {cat
                ? cat.subs.slice(0, 4).map((s) => (
                    <li key={s.name}>
                      <QuietLink href={s.href} transitionTypes={['nav-forward']} className="group block">
                        <StoreImage src={s.image.src} alt="" fit={s.image.fit} inset="sm" sizes="(min-width:1024px) 135px, 38vw" className="rounded-md" />
                        <span className="mt-1.5 block truncate t-caption font-semibold text-ink-2 group-hover:text-burgundy">{s.name}</span>
                      </QuietLink>
                    </li>
                  ))
                : Array.from({ length: 4 }, (_, i) => (
                    <li key={i}>
                      <Skeleton className="aspect-square w-full rounded-md" />
                      <Skeleton className="mt-2 h-3 w-2/3" />
                    </li>
                  ))}
            </ul>
            <Link href={`/store/c/${id}`} transitionTypes={['nav-forward']} className="relative after:absolute after:-inset-x-2 after:-bottom-3 after:top-0 after:content-[''] mt-auto inline-flex items-center gap-1.5 pt-4 text-[14px] font-bold text-burgundy hover:underline">
              See all <ArrowRight className="size-4" />
            </Link>
          </Card>
        ))}
      </Rail>
    </Section>
  );
}
