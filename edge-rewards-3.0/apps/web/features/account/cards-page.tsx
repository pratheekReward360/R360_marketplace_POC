'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { motion } from 'motion/react';
import { ArrowRight, CreditCard, Sparkles } from 'lucide-react';
import { account, type Card as AxisCard } from '@edge/api';
import { fmtDayMonth, fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { AccountLayout } from './layout';

/** Card art per product. Built in CSS so it stays sharp and themable; the Axis mark is the real logo. */
const ART: Record<AxisCard['art'], { bg: string; label: string; ink: string; lines: 'wave' | 'contour' | 'grid' }> = {
  burgundy: { bg: 'radial-gradient(120% 140% at 0% 0%, #b81a5e 0%, #8e1449 38%, #5b0b2f 72%, #3a061d 100%)', label: 'BURGUNDY', ink: 'text-white', lines: 'wave' },
  magnus: { bg: 'linear-gradient(135deg, #2b2b33 0%, #121217 100%)', label: 'MAGNUS', ink: 'text-white', lines: 'wave' },
  atlas: { bg: 'radial-gradient(120% 140% at 100% 0%, #3b4250 0%, #232831 45%, #12151b 100%)', label: 'ATLAS', ink: 'text-white', lines: 'contour' },
  select: { bg: 'linear-gradient(135deg, #5a1030 0%, #2a0716 100%)', label: 'SELECT', ink: 'text-white', lines: 'wave' },
  debit: { bg: 'radial-gradient(130% 140% at 0% 100%, #6e0f38 0%, #4a0a26 45%, #22040f 100%)', label: 'BURGUNDY DEBIT', ink: 'text-white', lines: 'grid' },
};

const NETWORK: Record<AxisCard['network'], string> = { Visa: 'VISA', Mastercard: 'mastercard', RuPay: 'RuPay', Amex: 'AMEX' };

export function CardArt({ card, className }: { card: AxisCard; className?: string }) {
  const a = ART[card.art];
  return (
    <div className={cn('relative aspect-[1.586] w-full overflow-hidden rounded-[16px] shadow-[0_24px_48px_-20px_rgb(20_4_12/.6),0_6px_14px_-6px_rgb(20_4_12/.35)] ring-1 ring-white/10', a.ink, className)} style={{ background: a.bg }}>
      <svg className="absolute inset-0 h-full w-full opacity-[.14]" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden>
        {a.lines === 'wave' &&
          Array.from({ length: 13 }, (_, i) => <path key={i} d={`M-20 ${30 + i * 13} C 80 ${-10 + i * 15}, 200 ${100 + i * 8}, 340 ${25 + i * 13}`} fill="none" stroke="#fff" strokeWidth="0.7" />)}
        {a.lines === 'contour' &&
          Array.from({ length: 11 }, (_, i) => <ellipse key={i} cx="250" cy="40" rx={30 + i * 22} ry={18 + i * 15} fill="none" stroke="#fff" strokeWidth="0.7" transform="rotate(-18 250 40)" />)}
        {a.lines === 'grid' &&
          Array.from({ length: 16 }, (_, i) => <line key={i} x1={i * 24 - 60} y1="0" x2={i * 24 + 40} y2="200" stroke="#fff" strokeWidth="0.6" />)}
      </svg>
      {card.art === 'debit' && <div className="absolute inset-y-0 right-0 w-1/3 bg-[linear-gradient(90deg,transparent,rgb(214_170_92/.18))]" />}
      <div className="relative flex h-full flex-col p-[6%]">
        <div className="flex items-start justify-between">
          <img src="/EdgeRewards3.0/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-[14%] min-h-5" />
          <span className="text-[clamp(12px,3.6cqw,14px)] font-black italic tracking-[0.14em] text-white/90">{a.label}</span>
        </div>
        {/* chip */}
        <span className="mt-[7%] block h-[17%] w-[13%] rounded-[5px] bg-[linear-gradient(135deg,#e9d39b,#b8954a_55%,#e6cf94)] shadow-inner" aria-hidden />
        <div className="mt-auto flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="t-num text-[clamp(14px,4.4cqw,19px)] font-semibold tracking-[0.14em]">•••• {card.last4}</p>
            <p className="mt-1 t-micro font-semibold uppercase tracking-[0.08em] text-white/75">Aarav Kapoor</p>
          </div>
          <span className={cn('shrink-0 font-black italic', card.network === 'Mastercard' ? 't-caption not-italic tracking-tight' : 't-body')}>
            {card.network === 'Mastercard' ? (
              <span className="flex items-center">
                <span className="size-6 rounded-full bg-[#eb001b]/90" />
                <span className="-ml-2.5 size-6 rounded-full bg-[#f79e1b]/90 mix-blend-screen" />
              </span>
            ) : (
              NETWORK[card.network]
            )}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CardsPage() {
  const { data, isPending, error, refetch } = useApi(account.listCards);
  return (
    <AccountLayout lead="Your " accent="Axis cards" sub="Cards linked to your EDGE REWARDS account. Every spend earns points." phoneTitle="Cards">
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[380px] rounded-lg lg:h-[248px]" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <Card>
          <EmptyState icon={<CreditCard />} title="No cards linked" body="Cards you hold with Axis Bank show here automatically." />
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1 lg:gap-6">
          {data.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
              <Card className="flex h-full flex-col overflow-hidden lg:flex-row">
                <div className="grid place-items-center border-b border-line bg-[radial-gradient(120%_120%_at_50%_0%,#F4EBF9_0%,#ffffff_75%)] px-6 pb-6 pt-7 [container-type:inline-size] lg:w-[340px] lg:shrink-0 lg:border-b-0 lg:border-r lg:py-7">
                  <motion.div whileHover={{ rotate: -1.5, y: -3 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="w-full max-w-[300px]">
                    <CardArt card={c} />
                  </motion.div>
                </div>
                <div className={cn('flex flex-1 flex-col p-5 lg:p-7', !c.bill && 'lg:justify-center')}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="t-h4 text-ink">{c.name}</p>
                      <p className="mt-0.5 t-body-s text-ink-2">
                        {c.kind === 'credit' ? 'Credit card' : 'Debit card'} · {c.network} · •••• {c.last4}
                      </p>
                    </div>
                    {c.isPrimary && <Badge tone="solid">Primary</Badge>}
                  </div>
                  <p className="mt-3 flex items-center gap-2 t-body-s text-ink">
                    <Sparkles className="size-4 shrink-0 text-burgundy" />
                    <span>
                      Earns <b>{c.earnRate}</b>
                    </span>
                  </p>
                  {c.bill ? (
                    <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-line pt-4 max-lg:mt-4">
                      <div>
                        <p className="t-caption text-ink-3">Bill due {fmtDayMonth(c.bill.dueOn)}</p>
                        <p className="mt-0.5 t-stat text-ink">{fmtINR(c.bill.totalDueInr)}</p>
                        <p className="t-caption text-ink-3">Minimum {fmtINR(c.bill.minDueInr)}</p>
                      </div>
                      <Button href={`/bills/card?card=${c.id}`} variant="secondary" trailing={<ArrowRight className="size-4" />}>
                        Pay with points
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-4 border-t border-line pt-4 t-body-s text-ink-2">Linked to your Burgundy savings account. Debit card spends earn points too.</p>
                  )}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
      <p className="mt-6 t-caption text-ink-3">
        To block, replace or add a card, use the Axis Mobile app. <Link href="/help/payments" className="tap-target font-bold text-burgundy hover:underline">Card FAQs</Link>
      </p>
    </AccountLayout>
  );
}
