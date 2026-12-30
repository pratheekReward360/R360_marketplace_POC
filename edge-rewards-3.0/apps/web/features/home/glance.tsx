'use client';

import Link from 'next/link';
import { wallet } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtINRCompact, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AnimatedNumber, Skeleton } from '@/components/ui';

/**
 * Your EDGE, at a glance (design-review fix #8/#10): four cards, one style — white, same label,
 * same 32px number on the same baseline, a footer row. Colour only as an accent.
 */
export function Glance() {
  const { data: w } = useWallet();
  const { data: e } = useApi(wallet.earnings);
  return (
    <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 max-lg:[mask-image:linear-gradient(to_right,transparent,#000_16px,#000_calc(100%-16px),transparent)] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible lg:px-0">
      <GlanceCard label="Points balance" href="/points">
        {w ? <AnimatedNumber value={w.points} className="text-burgundy" /> : <Skeleton className="h-8 w-32" />}
        <Sparkline values={e?.months.map((m) => m.points) ?? []} labels={e?.months.map((m) => m.month) ?? []} />
        <Foot>{w ? <span className="font-bold text-success">+{fmtNum(w.earnedThisMonth)} this month</span> : '…'}</Foot>
      </GlanceCard>

      <GlanceCard label="Expiring soon" href="/points/expiring">
        {w?.expiring ? <span className="text-ink">{fmtNum(w.expiring.points)}</span> : <Skeleton className="h-8 w-24" />}
        <p className="mt-3 line-clamp-2 t-body-s text-ink-2">Enough for a Domino’s voucher and a BPCL fuel top-up.</p>
        <Foot>
          <span className="font-bold text-warning">Expire {w?.expiring ? fmtDayMonth(w.expiring.on) : ''}</span>
          <span className="font-bold text-burgundy">Use them →</span>
        </Foot>
      </GlanceCard>

      <GlanceCard label="Milestone bonus" href="/points/tier">
        {w?.milestone ? <span className="text-ink">{fmtINRCompact(w.milestone.spendTargetInr - w.milestone.spentInr)} to go</span> : <Skeleton className="h-8 w-28" />}
        {w?.milestone && <Progress value={w.milestone.spentInr / w.milestone.spendTargetInr} />}
        <Foot>{w?.milestone ? <span>Unlocks <b className="text-ink">{fmtNum(w.milestone.bonusPoints)} bonus points</b></span> : '…'}</Foot>
      </GlanceCard>

      <GlanceCard label="Saved this year" href="/points/history">
        {w ? <span className="text-ink">{fmtINR(w.savedThisYear.totalInr)}</span> : <Skeleton className="h-8 w-28" />}
        {w && (
          <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-canvas">
            {w.savedThisYear.parts.map((p, i) => (
              <span key={p.label} className={cn(['bg-burgundy', 'bg-pink', 'bg-[#E8A3BF]'][i])} style={{ width: `${(p.inr / w.savedThisYear.totalInr) * 100}%` }} />
            ))}
          </div>
        )}
        <Foot>
          {w?.savedThisYear.parts.map((p, i) => (
            <span key={p.label} className="inline-flex items-center gap-1">
              <span className={cn('size-2 rounded-full', ['bg-burgundy', 'bg-pink', 'bg-[#E8A3BF]'][i])} />
              {p.label} {fmtINRCompact(p.inr)}
            </span>
          ))}
        </Foot>
      </GlanceCard>
    </div>
  );
}

function GlanceCard({ label, href, children }: { label: string; href: string; children: React.ReactNode }) {
  const [num, ...rest] = Array.isArray(children) ? children : [children];
  return (
    <Link href={href} className="flex w-[80%] shrink-0 snap-start flex-col rounded-lg border border-line bg-white p-5 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised sm:w-[46%] lg:w-auto lg:p-6">
      <p className="t-eyebrow text-ink-3">{label}</p>
      <div className="mt-2 flex h-10 items-end text-[30px] font-bold leading-none lg:text-[32px]">{num}</div>
      <div className="flex flex-1 flex-col">{rest}</div>
    </Link>
  );
}

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 t-caption text-ink-2">{children}</div>;
}

function Progress({ value }: { value: number }) {
  return (
    <div className="mt-4">
      <div className="h-2 overflow-hidden rounded-full bg-blush">
        <div className="h-full rounded-full bg-gradient-to-r from-burgundy to-pink" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <p className="mt-1.5 t-caption text-ink-3">{Math.round(value * 100)}% of this year’s target</p>
    </div>
  );
}

function Sparkline({ values, labels }: { values: number[]; labels: string[] }) {
  if (values.length < 2) return <Skeleton className="mt-4 h-12 w-full" />;
  const w = 240;
  const h = 48;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 6 - ((v - min) / Math.max(1, max - min)) * (h - 12)] as const);
  const d = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1]!;
    const cx = (px + x) / 2;
    return `${acc} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, '');
  const last = pts[pts.length - 1]!;
  return (
    <div className="mt-3">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#C80F55" stopOpacity=".22" />
            <stop offset="1" stopColor="#C80F55" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L${w},${h} L0,${h} Z`} fill="url(#spark)" />
        <path d={d} fill="none" stroke="#97144D" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
        <circle cx={last[0]} cy={last[1]} r="4" fill="#fff" stroke="#C80F55" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1 flex justify-between t-micro text-ink-3">
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </div>
    </div>
  );
}
