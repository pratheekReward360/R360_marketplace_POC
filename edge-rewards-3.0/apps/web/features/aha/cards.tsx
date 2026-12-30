'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, Check, ChevronRight, Plane } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { aha } from '@edge/api';
import { fmtINR, fmtNum, splitPay } from '@edge/core';
import { useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { PayYourWay } from '@/components/commerce/pay-your-way';
import { Badge, BrandLogo, Card, Coin, Points, SuccessTick, Timeline } from '@/components/ui';
import { ActionList } from './actions';
import { AhaIcon, AhaIconTile, CARD_LABEL, nb } from './bits';
import { useAha } from './store';

type Variant = 'inline' | 'panel';

/** A card from AHA!. Inline (phone chat) it sits in its own Card; in the web panel it fills the panel. */
export function AhaCardView({ card, variant = 'inline', className, animate = true }: { card: aha.Card; variant?: Variant; className?: string; animate?: boolean }) {
  const body = (() => {
    switch (card.type) {
      case 'plan':
        return <PlanBody card={card} variant={variant} />;
      case 'options':
        return <OptionsBody card={card} variant={variant} />;
      case 'comparison':
        return <ComparisonBody card={card} variant={variant} />;
      case 'receipt':
        return <ReceiptBody card={card} variant={variant} />;
      case 'status':
        return <StatusBody card={card} variant={variant} />;
    }
  })();
  return (
    <motion.div initial={animate ? { opacity: 0, y: 14, scale: 0.985 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 30 }} className={className}>
      {variant === 'inline' ? <Card className="overflow-hidden">{body}</Card> : body}
    </motion.div>
  );
}

const pad = (v: Variant) => (v === 'inline' ? 'px-4' : 'px-0');

function Head({ card, variant, aside }: { card: aha.Card; variant: Variant; aside?: ReactNode }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 pb-3 pt-4', pad(variant), variant === 'panel' && 'pt-0')}>
      <div className="min-w-0">
        {variant === 'inline' && <p className="mb-1 t-eyebrow text-burgundy">{card.eyebrow}</p>}
        <h3 className={cn('text-ink text-balance', variant === 'panel' ? 't-h3' : 't-h4')}>{nb(card.title)}</h3>
        {card.subtitle && <p className="mt-0.5 t-body-s text-ink-2 text-pretty">{nb(card.subtitle)}</p>}
      </div>
      {aside}
    </div>
  );
}

function Visual({ logo, image, icon, name, size = 44 }: { logo: string | null; image: string | null; icon: string | null; name: string; size?: number }) {
  if (logo) return <BrandLogo src={logo} name={name} size={size} />;
  if (image) return <Thumb src={image} icon={icon ?? 'hotel'} size={size} />;
  return <AhaIconTile name={icon} size={size} />;
}

/** Photo thumbnail: a blush tile with the category glyph until the photo has loaded, then it fades in. */
function Thumb({ src, icon, size }: { src: string; icon: string; size: number }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-[12px] bg-blush text-burgundy/60" style={{ width: size, height: size }}>
      <AhaIcon name={icon} className="size-[18px]" />
      <Image src={src} alt="" fill sizes={`${size * 2}px`} onLoad={() => setLoaded(true)} className={cn('object-cover transition-opacity duration-300', loaded ? 'opacity-100' : 'opacity-0')} />
    </span>
  );
}

/** Plan hero photo with a soft brand placeholder until it loads. Shorter on short web viewports. */
function Hero({ src, variant }: { src: string; variant: Variant }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={cn('relative h-[120px] overflow-hidden bg-[linear-gradient(135deg,var(--color-blush),var(--color-lavender))]', variant === 'panel' && 'mb-4 rounded-lg [@media(max-height:860px)]:h-24')}>
      <Image src={src} alt="" fill loading="eager" sizes="(min-width:1024px) 440px, 100vw" onLoad={() => setLoaded(true)} className={cn('object-cover transition-opacity duration-300', loaded ? 'opacity-100' : 'opacity-0')} />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgb(151_20_77/0)_40%,rgb(74_10_38/.10))] mix-blend-multiply" />
    </div>
  );
}

/** Inline (phone) cards carry their actions; in the web panel they sit in the panel's sticky footer instead. */
function Actions({ card, variant }: { card: aha.Card; variant: Variant }) {
  if (!card.actions.length || variant === 'panel') return null;
  return <ActionList actions={card.actions} className="px-4 pb-4 pt-1" />;
}

/* ───────────── Plan ───────────── */

function PlanBody({ card, variant }: { card: aha.PlanCard; variant: Variant }) {
  return (
    <div>
      {card.image && <Hero src={card.image} variant={variant} />}
      <Head card={card} variant={variant} />
      <ul className={cn('divide-y divide-line border-y border-line', variant === 'panel' && 'border-line')}>
        {card.items.map((it) => (
          <li key={it.id}>
            <Row href={it.href} className={cn('flex gap-3 py-3.5', variant === 'inline' ? 'px-4' : 'px-0')}>
              <Visual logo={it.logo} image={it.image} icon={it.icon} name={it.title} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 t-body-s font-bold text-ink text-balance">{nb(it.title)}</p>
                  {it.price ? <Points value={it.price.points} size="sm" className="shrink-0" /> : it.amount ? <span className="shrink-0 t-body-s font-bold text-ink">{it.amount}</span> : null}
                </div>
                {it.lines.map((l) => (
                  <p key={l} className="t-caption text-ink-2">
                    {nb(l)}
                  </p>
                ))}
                {it.badge && (
                  <Badge tone={it.badge.tone} className="mt-1.5">
                    {it.badge.label}
                  </Badge>
                )}
              </div>
            </Row>
          </li>
        ))}
      </ul>
      {variant === 'panel' ? <PanelPay card={card} className="mt-5" /> : <PlanPay card={card} className="mx-4 mt-4" />}
      {card.highlights.length > 0 && (
        <ul className={cn('space-y-1.5 py-4', pad(variant))}>
          {card.highlights.map((h) => (
            <li key={h} className="flex items-start gap-2 t-body-s text-ink-2">
              <Check className="mt-0.5 size-4 shrink-0 text-burgundy" strokeWidth={2.6} /> <span>{nb(h)}</span>
            </li>
          ))}
        </ul>
      )}
      <Actions card={card} variant={variant} />
    </div>
  );
}

const KIND_LABEL: Partial<Record<aha.PlanItem['kind'], string>> = { flight: 'Flights', hotel: 'Stay', experience: 'Experience', voucher: 'Gift card', transfer: 'Transfer', bill: 'Bill', subscription: 'Subscription' };
/** "Flights + stay" — what the total covers. */
const whatsIn = (card: aha.PlanCard) =>
  card.items
    .filter((i) => i.price)
    .map((i, k) => (k === 0 ? KIND_LABEL[i.kind] : KIND_LABEL[i.kind]?.toLowerCase()) ?? i.title)
    .join(' + ');

/** The plan total, in the same "Total" head the kit's checkout uses (above a hairline in the pay card). */
function TotalHead({ card }: { card: aha.PlanCard }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="t-eyebrow text-ink-3">Total</p>
        <p className="mt-1 t-caption text-ink-3">{nb(whatsIn(card))}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="flex items-center justify-end gap-1.5 text-ink">
          <Coin size={18} />
          <span className="inline-flex items-baseline gap-1">
            <span className="t-stat-s">{fmtNum(card.total.points)}</span>
            <span className="text-[13px] font-semibold text-ink-3">pts</span>
          </span>
        </p>
        <p className="mt-0.5 t-caption text-ink-3">Worth {fmtINR(card.total.inr)}</p>
      </div>
    </div>
  );
}

/** "8,250 pts left after this · Points kept to your 40,000 limit" — said once, under the split. */
function payCaption(balanceAfter: number, note: string | null) {
  const left = `${fmtNum(balanceAfter)} pts left after this`;
  return note && !/left after this/.test(note) ? `${left} · ${note}` : left;
}

/**
 * Phone: one pay card, one source of truth — the total on top, then what you pay as two halves (points | card),
 * then what's left. Same look as the kit's Pay your way at checkout, without the slider (you choose there).
 */
function PlanPay({ card, className }: { card: aha.PlanCard; className?: string }) {
  return (
    <div className={cn('rounded-lg bg-white p-4 ring-1 ring-inset ring-line', className)}>
      <div className="mb-4 border-b border-line pb-4">
        <TotalHead card={card} />
      </div>
      <p className="t-eyebrow text-ink-3">You pay</p>
      <div className="mt-3 grid grid-cols-2 items-end divide-x divide-line">
        <div className="min-w-0 pr-3">
          <p className="t-micro text-ink-3">Points</p>
          <p className="flex items-center gap-1.5 t-stat text-burgundy">
            <Coin size={20} />
            <span className="t-num">{fmtNum(card.pay.points)}</span>
          </p>
        </div>
        <div className="min-w-0 pl-3 text-right">
          <p className="t-micro text-ink-3">On your card</p>
          <p className="t-num t-stat text-ink">{fmtINR(card.pay.inr)}</p>
        </div>
      </div>
      <p className="mt-3 t-caption text-ink-3">{nb(payCaption(card.pay.balanceAfter, card.pay.note))}</p>
    </div>
  );
}

/** The split the customer is previewing on web (panel slider), or AHA!'s suggestion. */
function usePlanSplit(card: aha.PlanCard) {
  const { data: w } = useWallet();
  const preview = useAha((st) => st.shares[card.id]);
  const balance = w?.points ?? card.pay.points + card.pay.balanceAfter;
  if (preview === undefined) return { points: card.pay.points, inr: card.pay.inr, balance, after: card.pay.balanceAfter, note: card.pay.note, share: card.total.points ? card.pay.points / card.total.points : 1 };
  const sp = splitPay(card.total.points, balance, preview);
  return { points: sp.points, inr: sp.inr, balance, after: balance - sp.points, note: null, share: preview };
}

/** Web panel footer: what you pay, next to the actions. Follows the Pay-your-way slider above it. */
export function PlanTotal({ card, className }: { card: aha.PlanCard; className?: string }) {
  const sp = usePlanSplit(card);
  const split = sp.inr > 0;
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="shrink-0 t-body font-bold text-ink">You pay</p>
        <p className="inline-flex min-w-0 items-baseline gap-x-1.5 whitespace-nowrap">
          <Points value={sp.points} size="lg" />
          {split && (
            <span className="t-stat-s text-ink">
              <span className="font-semibold text-ink-3">+</span> {fmtINR(sp.inr)}
            </span>
          )}
        </p>
      </div>
      <p className="mt-1 text-right t-caption text-ink-3">{nb(payCaption(sp.after, sp.note))}</p>
    </div>
  );
}

/** Web panel: the kit's live Pay your way with the total in its head, so the customer can try a split. */
function PanelPay({ card, className }: { card: aha.PlanCard; className?: string }) {
  const sp = usePlanSplit(card);
  const setShare = useAha((st) => st.setShare);
  return (
    <div className={className}>
      <PayYourWay totalPoints={card.total.points} balance={sp.balance} share={sp.share} onShare={(v) => setShare(card.id, v)} head={<TotalHead card={card} />} />
      <p className="mt-2 t-caption text-ink-3">
        Preview only. {sp.inr > 0 ? 'The card part earns 10X. ' : ''}You confirm the split at checkout.
      </p>
    </div>
  );
}

function Row({ href, className, children }: { href: string | null; className?: string; children: ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} transitionTypes={['nav-forward']} className={cn('group transition-colors hover:bg-canvas/70', className)}>
      {children}
    </Link>
  );
}

/* ───────────── Options ───────────── */

function OptionsBody({ card, variant }: { card: aha.OptionsCard; variant: Variant }) {
  return (
    <div>
      <Head card={card} variant={variant} />
      <p className={cn('pb-2 t-micro font-bold uppercase tracking-[0.08em] text-ink-3', pad(variant))}>{card.metric}</p>
      <ol className={cn('divide-y divide-line border-y border-line', variant === 'panel' && 'border-line')}>
        {card.options.map((o) => (
          <li key={o.id}>
            <Row href={o.href} className={cn('flex items-start gap-3 py-3.5', variant === 'inline' ? 'px-4' : 'px-0')}>
              <Visual logo={o.logo} image={o.image} icon={o.icon} name={o.title} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 t-body-s font-bold text-ink">
                    <TitleWithBadge title={o.title} badge={o.badge} />
                  </p>
                  <span className="t-num shrink-0 whitespace-nowrap t-body-s font-bold text-ink">{o.value}</span>
                </div>
                {o.subtitle && <p className="t-caption text-ink-2">{nb(o.subtitle)}</p>}
                {o.score !== null && (
                  <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-blush-strong" aria-hidden>
                    <span className="block h-full rounded-full bg-burgundy" style={{ width: `${Math.max(4, o.score * 100)}%` }} />
                  </span>
                )}
                {o.note && <p className={cn('mt-1 t-caption', o.tone === 'warning' ? 'font-semibold text-warning' : 'text-ink-3')}>{nb(o.note)}</p>}
              </div>
            </Row>
          </li>
        ))}
      </ol>
      <div className="h-3" />
      <Actions card={card} variant={variant} />
    </div>
  );
}

/** Rows that actually help choose (identical values across every option are left out) and the ones that don't. */
function splitRows(card: aha.ComparisonCard) {
  const differ = card.rows.filter((r) => new Set(r.values).size > 1);
  const same = card.rows.filter((r) => new Set(r.values).size <= 1 && r.values.length > 0);
  return { differ: differ.length ? differ : card.rows, same: differ.length ? same : [] };
}

/** "All three: Breakfast included · Cancellation free" — what every option has in common, said once. */
function SameForAll({ rows, className }: { rows: aha.ComparisonCard['rows']; className?: string }) {
  if (!rows.length) return null;
  return (
    <p className={cn('t-caption text-ink-3', className)}>
      Same for all: {rows.map((r, i) => (
        <span key={r.label}>
          {i > 0 && ' · '}
          <span className="whitespace-nowrap">
            {r.label} {r.values[0]?.toLowerCase()}
          </span>
        </span>
      ))}
    </p>
  );
}

/** Title with a badge after it; the badge is glued to the last word so it never sits alone on a line. */
function TitleWithBadge({ title, badge }: { title: string; badge: aha.OptionsCard['options'][number]['badge'] }) {
  if (!badge) return <>{nb(title)}</>;
  const i = title.lastIndexOf(' ');
  const head = i > 0 ? title.slice(0, i + 1) : '';
  const tail = i > 0 ? title.slice(i + 1) : title;
  return (
    <>
      {nb(head)}
      <span className="whitespace-nowrap">
        {nb(tail)}
        <Badge tone={badge.tone} className="ml-2 align-[1px]">
          {badge.label}
        </Badge>
      </span>
    </>
  );
}

/** A value that reads on its own in a sentence: "4.6 ★", "2 min walk to beach". */
const fact = (label: string, value: string) => (/★|₹|pts/.test(value) ? value : /walk$/.test(value) ? `${value} to ${label.toLowerCase()}` : `${value} ${label.toLowerCase()}`);

/**
 * Phone: one compact row per option — the AHA! pick first, its link on the title line, then only the values that
 * differ, three to a line.
 */
function ComparisonStack({ card }: { card: aha.ComparisonCard }) {
  const { differ } = splitRows(card);
  const figures = differ.length > 3 ? [differ[0]!, differ[differ.length - 1]!] : differ;
  const inline = differ.length > 3 ? differ.slice(1, -1) : [];
  const order = card.columns.map((c, i) => ({ c, i })).sort((a, b) => Number(b.c.recommended) - Number(a.c.recommended));
  return (
    <ul className="divide-y divide-line border-y border-line">
      {order.map(({ c, i }) => {
        const body = (
          <>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 t-body-s font-bold text-ink">
                <span>{nb(c.title)}</span>
                {c.recommended && <Badge tone="solid">AHA! pick</Badge>}
              </p>
              {(c.subtitle || inline.length > 0) && (
                <p className="t-caption text-ink-3">{nb([c.subtitle, ...inline.map((r) => fact(r.label, r.values[i] ?? ''))].filter(Boolean).join(' · '))}</p>
              )}
              <dl className={cn('mt-2.5 grid gap-x-3', figures.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
                {figures.map((r, k) => (
                  <div key={r.label} className={cn('min-w-0', k === figures.length - 1 && figures.length > 1 && 'text-right')}>
                    <dt className="truncate t-micro text-ink-3">{r.label}</dt>
                    <dd className="t-num t-body-s font-bold text-ink">{nb(r.values[i])}</dd>
                  </div>
                ))}
              </dl>
              {c.note && <p className="mt-1.5 t-caption font-semibold text-burgundy">{nb(c.note)}</p>}
            </div>
            {c.href && <ChevronRight className="size-5 shrink-0 self-center text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />}
          </>
        );
        const cls = cn('flex min-h-16 items-start gap-3 px-4 py-3.5', c.recommended && 'bg-lavender');
        return (
          <li key={c.id}>
            {c.href ? (
              <Link href={c.href} transitionTypes={['nav-forward']} aria-label={`${c.cta ?? 'Open'}: ${c.title}`} className={cn('group transition-colors active:bg-canvas', cls, !c.recommended && 'hover:bg-canvas/70')}>
                {body}
              </Link>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────── Comparison ───────────── */

function ComparisonBody({ card, variant }: { card: aha.ComparisonCard; variant: Variant }) {
  const n = card.columns.length;
  const cols = `minmax(96px,0.9fr) repeat(${n}, minmax(0,1fr))`;
  const rec = (i: number) => card.columns[i]?.recommended;
  const { differ, same } = splitRows(card);
  return (
    <div>
      <Head card={card} variant={variant} />
      {variant === 'inline' && (
        <div className="pb-2 sm:hidden">
          <ComparisonStack card={card} />
        </div>
      )}
      <div className={cn('pb-2', variant === 'inline' ? 'hidden px-2 sm:block' : '')}>
        <div role="table" className="grid" style={{ gridTemplateColumns: cols }}>
          <div role="row" className="contents">
            <div className="px-2 pb-3" />
            {card.columns.map((c, i) => (
              <div key={c.id} role="columnheader" className={cn('flex flex-col gap-1.5 rounded-t-lg px-2 pb-3 pt-2.5', rec(i) && 'bg-lavender')}>
                {(c.image || c.logo) && <Visual logo={c.logo} image={c.image} icon={c.icon} name={c.title} size={40} />}
                <p className="t-body-s font-bold leading-snug text-ink">{nb(c.title)}</p>
                {c.subtitle && <p className="t-micro text-ink-3">{nb(c.subtitle)}</p>}
                {c.recommended && <Badge tone="solid" className="self-start">AHA! pick</Badge>}
                {c.note && <p className="t-micro font-semibold text-burgundy">{nb(c.note)}</p>}
              </div>
            ))}
          </div>
          {differ.map((r, ri) => (
            <div key={r.label} role="row" className="contents">
              <div role="rowheader" className={cn('border-t border-line px-2 py-2.5 t-caption text-ink-3', ri === differ.length - 1 && 'pb-3')}>
                {nb(r.label)}
              </div>
              {r.values.map((v, i) => (
                <div key={i} role="cell" className={cn('t-num border-t border-line px-2 py-2.5 t-body-s font-semibold text-ink', rec(i) && 'border-lavender-strong bg-lavender')}>
                  {nb(v)}
                </div>
              ))}
            </div>
          ))}
          {card.columns.some((c) => c.href) && (
            <div role="row" className="contents">
              <div className="border-t border-line" />
              {card.columns.map((c, i) => (
                <div key={c.id} className={cn('rounded-b-lg border-t border-line px-2 pb-3 pt-2.5', rec(i) && 'border-lavender-strong bg-lavender')}>
                  {c.href && (
                    <Link href={c.href} transitionTypes={['nav-forward']} className="group inline-flex items-start gap-1 t-body-s font-bold leading-snug text-burgundy hover:underline">
                      {c.cta ?? 'Open'}
                      <ArrowRight className="mt-0.5 size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <SameForAll rows={same} className={cn('pb-2', pad(variant))} />
      {card.footnote && <p className={cn('pb-3 t-caption text-ink-3', pad(variant))}>{nb(card.footnote)}</p>}
      <Actions card={card} variant={variant} />
    </div>
  );
}

/* ───────────── Receipt ───────────── */

function ReceiptBody({ card, variant }: { card: aha.ReceiptCard; variant: Variant }) {
  return (
    <div>
      <div className={cn('flex items-start gap-3 pb-3 pt-4', pad(variant), variant === 'panel' && 'pt-0')}>
        <SuccessTick size={44} className="shrink-0" />
        <div className="min-w-0 flex-1">
          {variant === 'inline' && <p className="mb-1 t-eyebrow text-success">{card.eyebrow}</p>}
          <h3 className="t-h4 text-ink">{nb(card.title)}</h3>
          {card.subtitle && <p className="mt-0.5 t-body-s text-ink-2 text-pretty">{nb(card.subtitle)}</p>}
        </div>
        <Badge tone={card.status.tone}>{card.status.label}</Badge>
      </div>
      <dl className={cn('divide-y divide-line border-y border-line', variant === 'panel' && 'border-line')}>
        {card.lines.map((l) => (
          <div key={l.label} className={cn('flex items-baseline justify-between gap-4 py-2.5', variant === 'inline' ? 'px-4' : 'px-0')}>
            <dt className="t-body-s text-ink-2">{nb(l.label)}</dt>
            <dd className="t-num text-right t-body-s font-bold text-ink">{nb(l.value)}</dd>
          </div>
        ))}
        {card.total && (
          <div className={cn('flex items-center justify-between gap-4 py-2.5', variant === 'inline' ? 'px-4' : 'px-0')}>
            <dt className="t-body-s font-bold text-ink">Up to</dt>
            <dd>
              <Points value={card.total.points} size="sm" />
            </dd>
          </div>
        )}
      </dl>
      <p className={cn('py-3 t-micro text-ink-3', pad(variant))}>{card.reference ? `Reference ${card.reference} · ` : ''}You can change or stop this any time.</p>
      <Actions card={card} variant={variant} />
    </div>
  );
}

/* ───────────── Status (trip) ───────────── */

function StatusBody({ card, variant }: { card: aha.StatusCard; variant: Variant }) {
  return (
    <div>
      <div className={cn('flex items-start gap-3 pb-3 pt-4', pad(variant), variant === 'panel' && 'pt-0')}>
        <Visual logo={card.logo} image={card.image} icon={card.icon ?? 'plane'} name={card.title} />
        <div className="min-w-0 flex-1">
          {variant === 'inline' && <p className="mb-1 t-eyebrow text-burgundy">{card.eyebrow}</p>}
          <h3 className="t-h4 text-ink">{nb(card.title)}</h3>
          {card.subtitle && <p className="mt-0.5 t-body-s text-ink-2 text-pretty">{nb(card.subtitle)}</p>}
        </div>
        <Badge tone={card.status.tone}>{card.status.label}</Badge>
      </div>
      {card.route && (
        <div className={cn('flex items-center gap-3 border-t border-line py-4', pad(variant))}>
          <End code={card.route.from.code} city={card.route.from.city} time={card.route.from.time} note={card.route.from.note} />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="t-micro text-ink-3">{card.route.duration}</span>
            <span className="relative flex w-full items-center">
              <span className="h-px flex-1 border-t border-dashed border-line-strong" />
              <Plane className="mx-1 size-4 rotate-45 text-burgundy" />
              <span className="h-px flex-1 border-t border-dashed border-line-strong" />
            </span>
            <span className="t-micro text-ink-3">Non-stop</span>
          </div>
          <End code={card.route.to.code} city={card.route.to.city} time={card.route.to.time} note={card.route.to.note} right />
        </div>
      )}
      <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line py-4', pad(variant))}>
        {card.facts.map((f) => (
          <div key={f.label} className="min-w-0">
            <dt className="t-micro text-ink-3">{f.label}</dt>
            <dd className="t-body-s font-bold text-ink">{nb(f.value)}</dd>
          </div>
        ))}
      </dl>
      {card.timeline.length > 0 && (
        <div className={cn('border-t border-line pb-2 pt-4', pad(variant))}>
          <Timeline items={card.timeline.map((x) => ({ title: x.title, sub: x.sub ?? undefined, state: x.state }))} />
        </div>
      )}
      <div className="h-2" />
      <Actions card={card} variant={variant} />
    </div>
  );
}

function End({ code, city, time, note, right }: { code: string; city: string; time: string; note: string | null; right?: boolean }) {
  return (
    <div className={cn('shrink-0', right && 'text-right')}>
      <p className="t-num t-h3 text-ink">{time}</p>
      <p className="t-body-s font-bold text-ink">{code}</p>
      <p className="t-caption text-ink-3">
        {city}
        {note ? ` · ${note}` : ''}
      </p>
    </div>
  );
}

/* ───────────── Web: compact reference in the chat ───────────── */

export function CardRef({ card, selected, onSelect }: { card: aha.Card; selected: boolean; onSelect: () => void }) {
  const stat =
    card.type === 'plan' ? (
      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <Points value={card.pay.points} size="sm" />
        {card.pay.inr > 0 && <span className="t-num t-body-s font-bold text-ink">+ {fmtINR(card.pay.inr)}</span>}
      </span>
    ) : card.type === 'options' ? (
      <span className="t-caption text-ink-3">{card.options.length} {card.options.length === 1 ? 'option' : 'options'}</span>
    ) : card.type === 'comparison' ? (
      <span className="t-caption text-ink-3">{card.columns.length} side by side</span>
    ) : (
      <Badge tone={card.status.tone}>{card.status.label}</Badge>
    );
  const icon = card.type === 'plan' ? (card.items[0]?.kind === 'voucher' ? 'gift' : 'plane') : card.type === 'options' ? 'sparkles' : card.type === 'comparison' ? 'transfer' : card.type === 'receipt' ? 'check' : 'plane-takeoff';
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      aria-pressed={selected}
      className={cn(
        'group flex w-full max-w-[560px] items-center gap-3.5 rounded-lg border bg-white p-3 pr-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-raised',
        selected ? 'border-burgundy/40 ring-2 ring-burgundy/15' : 'border-line',
      )}
    >
      <AhaIconTile name={icon} />
      <span className="min-w-0 flex-1">
        <span className="block t-eyebrow text-burgundy">{CARD_LABEL[card.type]}</span>
        <span className="block truncate t-body-s font-bold text-ink">{card.title}</span>
      </span>
      <span className="shrink-0">{stat}</span>
      <span className={cn('flex shrink-0 items-center gap-1 t-caption font-bold', selected ? 'text-burgundy' : 'text-ink-3 group-hover:text-burgundy')}>
        {selected ? 'Showing' : 'Show'}
        <ArrowRight className="size-3.5" />
      </span>
    </motion.button>
  );
}

/** Small coin + number used in panel headers. */
export function MiniPoints({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1 t-body-s font-bold text-ink">
      <Coin size={14} />
      <span className="t-num">{fmtNum(value)}</span>
    </span>
  );
}

export { AhaIcon };
