'use client';

/* eslint-disable @next/next/no-img-element */
import { motion } from 'motion/react';
import { Check, Gem, TrendingUp } from 'lucide-react';
import { account, wallet } from '@edge/api';
import { fmtDate, fmtINRCompact, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, ErrorState, IconTile, PageHeader, Skeleton } from '@/components/ui';
import { daysLeft, daysUntil } from './visuals';

const LADDER = ['Classic', 'Priority', 'Burgundy', 'Burgundy Private'] as const;

export function TierPage() {
  const { data, isPending, error, refetch } = useApi(wallet.tier);
  const { data: me } = useApi(account.me);
  const now = useClientValue(() => new Date());
  const tier = data?.tier ?? 'Burgundy';
  const idx = LADDER.indexOf(tier as (typeof LADDER)[number]);

  return (
    <>
      <PageHeader back={{ href: '/points', label: 'My Points' }} lead="Your " accent="tier" phoneTitle="Your tier" />
      <div className="container-edge pb-tabbar lg:pb-12">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <div className="flex flex-col gap-6 lg:gap-8">
            {/* Tier band: who you are on the left, where you sit on the ladder on the right */}
            <div className="relative overflow-hidden rounded-xl p-6 text-white shadow-raised max-[359px]:px-3 lg:px-10 lg:py-9" style={{ background: 'radial-gradient(120% 160% at 0% 0%, var(--color-pink) 0%, var(--color-burgundy) 38%, var(--color-burgundy-deep) 72%, var(--color-burgundy-ink) 100%)' }}>
              <svg className="absolute inset-0 h-full w-full opacity-[.10]" viewBox="0 0 600 240" preserveAspectRatio="none" aria-hidden>
                {Array.from({ length: 16 }, (_, i) => (
                  <path key={i} d={`M-20 ${30 + i * 14} C 160 ${-20 + i * 16}, 380 ${130 + i * 8}, 640 ${20 + i * 15}`} fill="none" stroke="#fff" strokeWidth="0.8" />
                ))}
              </svg>
              <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-14">
                <div>
                  <img src="/EdgeStore/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-6" />
                  <p className="mt-6 t-eyebrow text-white/75">Axis Bank relationship</p>
                  <p className="mt-1 t-hero font-black italic">{tier}</p>
                  <p className="mt-3 t-body text-white/80">{me ? `Member since ${fmtDate(me.memberSince)}` : '\u00a0'}</p>
                </div>
                <ol className="relative grid grid-cols-4" aria-label="Axis relationship tiers">
                  <span className="absolute left-[12.5%] right-[12.5%] top-[11px] h-0.5 bg-white/25" aria-hidden />
                  <span className="absolute left-[12.5%] top-[11px] h-0.5 bg-white" style={{ width: `${(Math.max(0, idx) / (LADDER.length - 1)) * 75}%` }} aria-hidden />
                  {LADDER.map((t, i) => (
                    <li key={t} aria-current={i === idx ? 'step' : undefined} className="relative flex flex-col items-center text-center">
                      <span className={cn('grid size-6 place-items-center rounded-full', i < idx ? 'bg-white text-burgundy' : i === idx ? 'bg-white ring-4 ring-white/30' : 'bg-burgundy-deep ring-2 ring-inset ring-white/40')}>
                        {i < idx && <Check className="size-3.5" strokeWidth={3} />}
                        {i === idx && <span className="size-2.5 rounded-full bg-burgundy" />}
                      </span>
                      <span className={cn('mt-2.5 px-1 t-caption leading-tight max-[359px]:px-0 text-balance', i === idx ? 'font-black text-white' : i < idx ? 'font-semibold text-white/85' : 'font-semibold text-white/60')}>{t}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Phone: the milestone (the one thing you can act on) comes straight after the band. */}
            <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
              <section className="min-w-0">
                <h2 className="mb-4 t-h3 text-ink">Your benefits</h2>
                {/* Phone: one list of short facts (72px rows), not a stack of boxes. Web: a 2 × 2 grid of cards. */}
                <Card className="divide-y divide-line overflow-hidden lg:hidden">
                  {(isPending ? [null, null, null, null] : data.benefits).map((b, i) =>
                    b ? (
                      <div key={b.title} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3">
                        <IconTile name={b.icon} />
                        <div className="min-w-0 flex-1">
                          <p className="t-body font-bold text-ink">{b.title}</p>
                          <p className="mt-0.5 t-body-s text-ink-2 text-pretty">{b.body}</p>
                        </div>
                      </div>
                    ) : (
                      <Skeleton key={i} className="mx-4 my-4 h-11" />
                    ),
                  )}
                </Card>
                <div className="hidden grid-cols-2 gap-5 lg:grid">
                  {(isPending ? [null, null, null, null] : data.benefits).map((b, i) =>
                    b ? (
                      <motion.div key={b.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                        <Card className="h-full p-6">
                          <IconTile name={b.icon} />
                          <p className="mt-4 t-h4 text-ink">{b.title}</p>
                          <p className="mt-1 t-body-s text-ink-2">{b.body}</p>
                        </Card>
                      </motion.div>
                    ) : (
                      <Skeleton key={i} className="h-[150px] w-full rounded-lg" />
                    ),
                  )}
                </div>
                {/* The one highlighted card: the next tier. */}
                <Card className="mt-4 flex flex-col gap-4 border-lavender-strong bg-lavender p-5 sm:flex-row sm:items-center lg:mt-6 lg:p-6">
                  <span className="hidden size-11 shrink-0 place-items-center rounded-[14px] bg-white text-burgundy sm:grid">
                    <Gem className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 t-h4 text-ink">
                      <Gem className="size-[18px] shrink-0 text-burgundy sm:hidden" /> Burgundy Private
                    </p>
                    <p className="mt-1 t-body-s text-ink-2">Our highest tier, with a dedicated private banker and bespoke privileges. Your relationship manager can tell you more.</p>
                  </div>
                  <Button href="/help/contact" variant="secondary" className="shrink-0 max-sm:w-full">
                    Talk to us
                  </Button>
                </Card>
              </section>

              <section className="max-lg:order-first">
                <h2 className="mb-4 t-h3 text-ink">Milestones</h2>
                {(isPending ? [null] : data.milestones).map((m, i) =>
                  m ? (
                    <Card key={m.title} className="p-5 lg:p-6">
                      <p className="t-eyebrow text-ink-3">{m.title}</p>
                      <div className="mt-4 flex items-center gap-5">
                        <Ring value={m.spentInr / m.targetInr} label={fmtINRCompact(m.spentInr)} sub={`of ${fmtINRCompact(m.targetInr)}`} />
                        <div className="min-w-0">
                          <p className="t-h4 text-ink text-pretty">
                            {fmtINRCompact(Math.max(0, m.targetInr - m.spentInr))} more for {m.reward.replace(' bonus', '')}
                          </p>
                          {now && <Badge className="mt-3">{daysLeft(Math.max(0, daysUntil(m.endsOn, now)))}</Badge>}
                        </div>
                      </div>
                      {now && (
                        <p className="mt-5 flex items-start gap-2.5 border-t border-line pt-4 t-body-s text-ink">
                          <TrendingUp className="mt-0.5 size-4 shrink-0 text-burgundy" />
                          <span>
                            {daysUntil(m.endsOn, now) > 31 ? (
                              <>
                                Spend about <b>{fmtINRCompact(Math.ceil((m.targetInr - m.spentInr) / Math.ceil(daysUntil(m.endsOn, now) / 30)))} a month</b> on your Burgundy card to get there by {fmtDate(m.endsOn)}.
                              </>
                            ) : (
                              <>
                                Spend <b>{fmtINRCompact(m.targetInr - m.spentInr)}</b> on your Burgundy card by {fmtDate(m.endsOn)}.
                              </>
                            )}
                          </span>
                        </p>
                      )}
                      <div className="mt-5 flex gap-3 max-[359px]:flex-col">
                        <Button href="/account/cards" variant="secondary" size="md">
                          My cards
                        </Button>
                        <Button href="/points/history?cat=card" variant="secondary" size="md">
                          Card spend points
                        </Button>
                      </div>
                    </Card>
                  ) : (
                    <Skeleton key={i} className="h-[260px] w-full rounded-lg" />
                  ),
                )}
                {!isPending && data.milestones.length === 0 && <p className="t-body text-ink-2">No milestones right now.</p>}
                <p className="mt-4 t-caption text-ink-3">Bonus points are credited within 30 days of the period ending. Spends on fuel, rent and wallets do not count.</p>
              </section>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/** Progress ring: burgundy at the start, brightest at the knob so the eye goes to where you are. */
function Ring({ value, label, sub }: { value: number; label: string; sub: string }) {
  const v = Math.max(0, Math.min(1, value));
  const size = 128;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const angle = v * 2 * Math.PI - Math.PI / 2;
  const kx = size / 2 + r * Math.cos(angle);
  const ky = size / 2 + r * Math.sin(angle);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${Math.round(v * 100)}% of the target`}>
      <svg width={size} height={size} className="block">
        <defs>
          <linearGradient id="ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#97144D" />
            <stop offset="1" stopColor="#C80F55" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-blush-strong)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v) }}
          transition={{ type: 'spring', stiffness: 60, damping: 18, delay: 0.2 }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <motion.circle cx={kx} cy={ky} r={8} fill="#C80F55" stroke="#fff" strokeWidth={3} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="t-stat-s leading-none text-ink">{label}</p>
          <p className="mt-1 t-caption text-ink-3">{sub}</p>
        </div>
      </div>
      <span className="sr-only">{fmtNum(Math.round(v * 100))} percent</span>
    </div>
  );
}
