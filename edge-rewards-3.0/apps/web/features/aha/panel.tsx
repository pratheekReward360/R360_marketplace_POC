'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { account, aha, trips, wallet } from '@edge/api';
import { fmtDay, fmtINR, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AnimatedNumber, Badge, BrandLogo, Coin, IconButton, Skeleton } from '@/components/ui';
import { ActionList } from './actions';
import { AhaIconTile, CARD_LABEL, nb } from './bits';
import { AhaCardView, PlanTotal } from './cards';
import { cardsOf, latestSteps, type LiveConvo } from './store';
import { StepChecklist } from './steps';

/**
 * Web right pane: the live "canvas" for the conversation.
 *  - While AHA! works: its step checklist, spinner → tick (the header counts the steps).
 *  - The current card in full (plan with totals and a live Pay-your-way preview, options, comparison…), with
 *    arrows to step through earlier cards. The card's actions sit in a sticky footer, so the next step is always
 *    on screen (1440×900 and 1280×800).
 *  - Before any card: your points, what's coming up, and what AHA! is watching.
 * The panel is as tall as its content, up to the viewport; longer content scrolls inside it.
 */
export function ContextPanel({ convo, loading, onSelect }: { convo: LiveConvo | undefined; loading?: boolean; onSelect: (key: string | null) => void }) {
  const messages = convo?.messages ?? [];
  const cards = cardsOf(messages);
  const latest = latestSteps(messages);
  const streaming = !!convo?.streaming;
  const liveCard = streaming && latest ? cards.filter((c) => c.messageId === latest.message.id).at(-1) : undefined;
  const selectedIdx = convo?.selected ? cards.findIndex((c) => c.key === convo.selected) : -1;
  const idx = selectedIdx >= 0 ? selectedIdx : cards.length - 1;
  const current = cards[idx];
  const waitingForCard = streaming && !liveCard && selectedIdx < 0;
  const steps = latest?.steps ?? [];
  const working = streaming && steps.length > 0;
  const doneCount = steps.filter((s) => s.state === 'done').length;
  const showCard = !!current && !waitingForCard;

  const runningIdx = steps.findIndex((s) => s.state === 'running');
  const headingLoading = loading && !convo;
  const heading = headingLoading ? 'Loading your chat' : working && !liveCard ? `Working on it · step ${(runningIdx >= 0 ? runningIdx : doneCount - 1) + 1}` : showCard ? current.card.eyebrow || CARD_LABEL[current.card.type] : streaming ? 'Working on it' : 'Your EDGE today';

  return (
    <aside aria-label="AHA! plan" className="hidden min-h-0 py-5 lg:flex lg:flex-col">
      <div className="flex max-h-full min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line pl-5 pr-2">
          <p className="t-eyebrow text-burgundy" aria-live="polite">
            {heading}
          </p>
          {cards.length > 1 && showCard && !working && (
            <div className="flex items-center">
              <span className="t-num mr-1 t-caption text-ink-3">
                {idx + 1} of {cards.length}
              </span>
              <IconButton label="Earlier card" disabled={idx <= 0} onClick={() => onSelect(cards[idx - 1]!.key)}>
                <ChevronLeft className="size-5" />
              </IconButton>
              <IconButton label="Later card" disabled={idx >= cards.length - 1} onClick={() => onSelect(idx + 1 >= cards.length - 1 ? null : cards[idx + 1]!.key)}>
                <ChevronRight className="size-5" />
              </IconButton>
            </div>
          )}
        </div>

        <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 pt-5', showCard && current.card.actions.length > 0 ? 'pb-8 [mask-image:linear-gradient(to_bottom,#000_calc(100%-24px),transparent)]' : 'pb-5')}>
          {working && !liveCard && (
            <div className="mb-6">
              <StepChecklist steps={steps} running durationMs={null} bare />
            </div>
          )}
          {headingLoading ? (
            <div className="space-y-3" aria-hidden>
              <Skeleton className="h-[120px] w-full rounded-lg" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="mt-4 h-24 w-full rounded-lg" />
            </div>
          ) : (
          <AnimatePresence mode="wait" initial={false}>
            {showCard ? (
              <motion.div key={current.key} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.22 }}>
                <AhaCardView card={current.card} variant="panel" animate={false} />
                {!streaming && current.messageId === latest?.message.id && steps.length > 0 && (
                  <div className="mt-7 border-t border-line pt-5">
                    <StepChecklist steps={steps} running={false} durationMs={latest.message.durationMs} />
                  </div>
                )}
              </motion.div>
            ) : waitingForCard ? (
              <motion.div key="waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3 border-t border-line pt-5">
                <Skeleton className="h-[120px] w-full rounded-lg" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <p className="pt-2 t-caption text-ink-3">Your plan appears here as AHA! builds it.</p>
              </motion.div>
            ) : (
              <motion.div key="summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Summary />
                {!streaming && latest && steps.length > 0 && (
                  <div className="mt-7 border-t border-line pt-5">
                    <StepChecklist steps={steps} running={false} durationMs={latest.message.durationMs} />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          )}
        </div>

        {showCard && current.card.actions.length > 0 && (
          <div className="shrink-0 border-t border-line bg-white px-5 pb-4 pt-4 shadow-[0_-10px_24px_-18px_rgb(16_24_40/.25)]">
            {current.card.type === 'plan' && <PlanTotal card={current.card} className="mb-3.5" />}
            <ActionList key={current.key} actions={current.card.actions} layout="footer" />
          </div>
        )}
        <GroundRules />
      </div>
    </aside>
  );
}

function SummaryRow({ href, visual, title, sub, aside }: { href: string; visual: ReactNode; title: ReactNode; sub: ReactNode; aside?: ReactNode }) {
  return (
    <li>
      <Link href={href} transitionTypes={['nav-forward']} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-canvas/70">
        {visual}
        <span className="min-w-0 flex-1">
          <span className="block truncate t-body-s font-bold text-ink">{typeof title === 'string' ? nb(title) : title}</span>
          <span className="block truncate t-caption text-ink-3">{typeof sub === 'string' ? nb(sub) : sub}</span>
        </span>
        {aside}
      </Link>
    </li>
  );
}

function RowsSkeleton({ n }: { n: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="flex items-center gap-3 py-2.5">
          <Skeleton className="size-10 rounded-[12px]" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </li>
      ))}
    </>
  );
}

/** Before any card: points, what's coming up (bill, expiring points, next trip) and what AHA! is watching. */
function Summary() {
  const { data: w } = useWallet();
  const { data: cards, isPending: cardsPending } = useApi(account.listCards);
  const { data: exp } = useApi(wallet.expiring);
  const { data: tripList } = useApi(trips.listTrips, { query: { status: 'upcoming' } });
  const { data: watch, isPending: watchPending } = useApi(aha.listWatch);
  const bill = cards?.find((c) => c.isPrimary && c.bill) ?? cards?.find((c) => c.bill);
  const trip = [...(tripList ?? [])].sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  const firstExp = exp?.batches[0];
  // Watched items already shown under "Coming up" are not repeated.
  const watching = (watch?.items ?? []).filter((i) => !i.paused && i.kind !== 'bill' && i.kind !== 'expiring_points' && i.kind !== 'trip').slice(0, 3);
  const day = (d: string) => fmtDay(`${d}T10:00:00`);

  return (
    <div className="space-y-7">
      <section>
        <p className="t-eyebrow text-ink-3">Your points</p>
        <div className="mt-2 flex items-center gap-2 t-stat-l text-ink">
          <Coin size={30} />
          {w ? <AnimatedNumber value={w.points} /> : <Skeleton className="h-8 w-32" />}
        </div>
        {w && (
          <p className="mt-2 t-body-s text-ink-2">
            Worth {fmtINR(w.worthInr)} · {fmtNum(w.miles)} EDGE Miles
          </p>
        )}
      </section>

      <section>
        <p className="mb-1 t-eyebrow text-ink-3">Coming up</p>
        <ul>
          {cardsPending ? (
            <RowsSkeleton n={3} />
          ) : (
            <>
              {bill?.bill && (
                <SummaryRow
                  href="/bills/card"
                  visual={<AhaIconTile name="card" size={40} />}
                  title={`${bill.name.replace('Axis Bank ', '').replace(' Credit Card', '')} card bill`}
                  sub={`${fmtINR(bill.bill.totalDueInr)} · due ${day(bill.bill.dueOn)}`}
                />
              )}
              {firstExp && exp && (
                <SummaryRow
                  href="/points/expiring"
                  visual={<AhaIconTile name="clock" size={40} />}
                  title={`${fmtNum(exp.total)} points expiring`}
                  sub={`First ${fmtNum(firstExp.points)} on ${day(firstExp.on)}`}
                  aside={<Badge tone="warning">Expiring</Badge>}
                />
              )}
              {trip && (
                <SummaryRow
                  href={`/trips/${trip.ref}`}
                  visual={trip.details.type === 'flight' ? <BrandLogo src={trip.details.airline.logo} name={trip.details.airline.name} size={40} /> : <AhaIconTile name="plane" size={40} />}
                  title={trip.title}
                  sub={`${trip.details.type === 'flight' ? `${trip.details.airline.name} ${trip.details.legs[0]?.flightNo ?? ''} · ` : ''}${fmtDay(trip.startAt)}`}
                />
              )}
            </>
          )}
        </ul>
      </section>

      <section>
        <div className="mb-1 flex items-center justify-between">
          <p className="t-eyebrow text-ink-3">AHA! is watching</p>
          <Link href="/aha/watch" transitionTypes={['nav-forward']} className="tap-target inline-flex min-h-8 items-center gap-1 t-caption font-bold text-burgundy hover:underline">
            See all {watch ? watch.stats.watching : ''} <ArrowRight className="size-3.5" />
          </Link>
        </div>
        <ul>
          {watchPending ? (
            <RowsSkeleton n={2} />
          ) : (
            watching.map((it) => (
              <SummaryRow
                key={it.id}
                href={it.href}
                visual={it.logo ? <BrandLogo src={it.logo} name={it.title} size={40} /> : <AhaIconTile name={it.icon} size={40} />}
                title={it.title}
                sub={it.rule}
                aside={<Badge tone={it.status.tone}>{it.status.label}</Badge>}
              />
            ))
          )}
        </ul>
      </section>
    </div>
  );
}

/** One line: the limits AHA! works within. */
function GroundRules() {
  const { data: s } = useApi(aha.getSettings);
  const limit = s?.limits.perActionPoints ?? 2000;
  return (
    <div className="flex shrink-0 items-center gap-2.5 border-t border-line bg-white px-5 py-3">
      <ShieldCheck className="size-[18px] shrink-0 text-burgundy" />
      <p className="min-w-0 flex-1 truncate t-caption text-ink-2">{limit > 0 ? `Spends on its own only up to ${fmtNum(limit)} pts` : 'Always asks before spending'}</p>
      <Link href="/aha/settings" transitionTypes={['nav-forward']} className="tap-target shrink-0 t-caption font-bold text-burgundy hover:underline">
        Settings
      </Link>
    </div>
  );
}
