'use client';

import Link from 'next/link';
import { Check, Repeat } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { bills } from '@edge/api';
import { fmtDayMonth, fmtINR } from '@edge/core';
import { cn } from '@/lib/cn';
import { Glyph } from './shared';

type Item = bills.TimelineItem;
const MIN = -3;
const LABEL_W = 72;
const PAD = 30;

/** Several payments on one day become one tick with the day's total (no stack of identical date labels). */
function groupPaid(list: Item[]): Item[] {
  const out: Item[] = [];
  for (const it of list) {
    const prev = out.find((x) => x.state === 'paid' && it.state === 'paid' && x.on === it.on);
    if (prev) {
      prev.amountInr += it.amountInr;
      prev.name = `${(Number(prev.name.split(' ')[0]) || 1) + 1} bills`;
      prev.accountId = `paid-${it.on}`;
      prev.href = '/bills/history';
    } else out.push({ ...it });
  }
  return out.sort((a, b) => a.inDays - b.inDays);
}

/**
 * Web: a proportional timeline from 3 days ago to just past the last bill (10–30 days). One marker style (white, burgundy ring,
 * burgundy icon); the next bill due is filled. Labels (date + amount) stagger above/below by distance,
 * never by index, so close dates don't collide.
 */
export function DueTimeline({ items: all }: { items: Item[] }) {
  const items = groupPaid(all.filter((x) => x.inDays >= MIN));
  // Scale to the last bill (at least 10 days, at most 30) so upcoming dues use the full width.
  const MAX = Math.min(30, Math.max(10, ...items.map((x) => x.inDays + 3)));
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const nextId = items.find((x) => x.state === 'due' || x.state === 'overdue')?.accountId;
  const x = (d: number) => PAD + ((Math.max(MIN, Math.min(MAX, d)) - MIN) / (MAX - MIN)) * Math.max(0, w - PAD * 2);

  const placed = useMemo(() => {
    // 1) Spread markers so they never overlap (min 42px apart), keeping each cluster centred on its dates.
    const GAP = 42;
    const pts = items.map((it) => ({ it, tx: x(it.inDays), cx: x(it.inDays), lane: 0 }));
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < pts.length; i++) if (pts[i]!.cx < pts[i - 1]!.cx + GAP) pts[i]!.cx = pts[i - 1]!.cx + GAP;
      // re-centre each cluster
      let start = 0;
      for (let i = 1; i <= pts.length; i++) {
        if (i === pts.length || pts[i]!.cx - pts[i - 1]!.cx > GAP + 0.5) {
          const group = pts.slice(start, i);
          const shift = group.reduce((a, p) => a + (p.cx - p.tx), 0) / group.length;
          group.forEach((p) => (p.cx -= shift));
          start = i;
        }
      }
    }
    pts.forEach((p) => (p.cx = Math.max(16, Math.min(w - 16, p.cx))));
    // 2) Labels: below by default, above when the one before is too close (by distance, not index).
    const ends = [-Infinity, -Infinity];
    for (const p of pts) {
      const left = p.cx - LABEL_W / 2;
      let lane = 0;
      if (left < ends[0]! + 6) lane = left >= ends[1]! + 6 ? 1 : ends[0]! <= ends[1]! ? 0 : 1;
      ends[lane] = p.cx + LABEL_W / 2;
      p.lane = lane;
    }
    return pts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, w, MAX]);

  const today = x(0);
  // Payments made today sit on the today dot; then the dot alone says "today".
  const busyToday = placed.some((p) => Math.abs(p.cx - today) < 64);
  return (
    <div ref={ref} className="relative h-[112px] select-none" role="list" aria-label="Bills in the next 30 days">
      {w > 0 && (
        <>
          {/* track */}
          <div className="absolute top-[54px] h-[3px] rounded-full bg-line" style={{ left: today, right: PAD }} />
          {/* today */}
          <div className="absolute top-[47px] size-[17px] -translate-x-1/2 rounded-full border-[3px] border-white bg-ink shadow-card" style={{ left: today }} />
          {!busyToday && (
            <span className="absolute top-[47px] -translate-x-full pr-3 text-right t-micro font-bold text-ink-2" style={{ left: today }}>
              Today
            </span>
          )}
                    {placed.map(({ it, tx, cx, lane }, i) => {
            const next = it.accountId === nextId && it.state !== 'paid';
            return (
              <motion.div
                key={`${it.accountId}-${it.on}`}
                role="listitem"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.04 }}
                className="absolute"
                style={{ left: cx, top: 0 }}
              >
                {Math.abs(tx - cx) > 1 && <span aria-hidden className="absolute top-[51px] h-[9px] w-[2px] rounded-full bg-burgundy/40" style={{ left: tx - cx - 1 }} />}
                <Link
                  href={it.href}
                  aria-label={`${it.name} ${fmtINR(it.amountInr)} ${it.state === 'paid' ? 'paid' : 'due'} ${fmtDayMonth(it.on)}`}
                  className="tap-target group absolute top-[39px] grid size-8 -translate-x-1/2 place-items-center rounded-full outline-none"
                >
                  <span
                    className={cn(
                      'relative grid size-8 place-items-center rounded-full transition group-hover:scale-110',
                      it.state === 'paid' && 'bg-success-soft text-success',
                      it.state === 'overdue' && 'bg-white text-danger ring-[1.5px] ring-danger',
                      (it.state === 'due' || it.state === 'autopay') && !next && 'bg-white text-burgundy ring-[1.5px] ring-burgundy',
                      next && 'bg-burgundy text-white shadow-cta',
                    )}
                  >
                    {it.state === 'paid' ? <Check className="size-4" strokeWidth={3} /> : <Glyph name={it.icon} className="size-4" />}
                    {it.state === 'autopay' && (
                      <span className="absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full bg-burgundy text-white ring-2 ring-white">
                        <Repeat className="size-2.5" strokeWidth={3} />
                      </span>
                    )}
                  </span>
                </Link>
                <div
                  className={cn('absolute w-[72px] -translate-x-1/2 text-center leading-tight', lane === 0 ? 'top-[78px]' : 'top-0')}
                >
                  <p className={cn('truncate t-micro font-bold', it.state === 'paid' ? 'text-ink-3' : 'text-ink')}>{fmtDayMonth(it.on)}</p>
                  <p className={cn('t-num truncate t-micro', next ? 'font-bold text-burgundy' : it.state === 'paid' ? 'text-ink-3' : 'text-ink-2')}>{fmtINR(it.amountInr)}</p>
                </div>
              </motion.div>
            );
          })}
        </>
      )}
    </div>
  );
}

/** Phone: the same bills as a thumb-friendly rail of date cells (no crowding on a narrow track). */
export function DueRail({ items }: { items: Item[] }) {
  const upcoming = items.filter((x) => x.state !== 'paid');
  const nextId = upcoming.find((x) => x.state === 'due' || x.state === 'overdue')?.accountId;
  if (!upcoming.length) return null;
  return (
    <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 max-sm:[mask-image:linear-gradient(to_right,#000_86%,transparent)] sm:[&>a]:w-auto sm:[&>a]:min-w-[120px] sm:[&>a]:flex-1" role="list" aria-label="Bills in the next 30 days">
      {upcoming.map((it) => {
        const next = it.accountId === nextId;
        const d = new Date(it.on + 'T00:00:00');
        return (
          <Link
            key={`${it.accountId}-${it.on}`}
            role="listitem"
            href={it.href}
            className={cn('flex w-[120px] shrink-0 flex-col rounded-lg bg-white p-3 ring-inset transition active:scale-[.98]', next ? 'ring-2 ring-burgundy' : 'ring-1 ring-line')}
          >
            <span className="flex items-baseline gap-1">
              <span className="t-num t-h3 font-bold !leading-none text-ink">{d.getDate()}</span>
              <span className="t-micro font-bold uppercase text-ink-3">{d.toLocaleString('en-IN', { month: 'short' })}</span>
            </span>
            <span className="mt-2 flex items-center gap-1.5 text-burgundy">
              <Glyph name={it.icon} className="size-4" />
              <span className="truncate t-caption font-semibold text-ink">{it.name}</span>
            </span>
            <span className={cn('mt-1 t-num t-body-s font-bold', next ? 'text-burgundy' : 'text-ink')}>{fmtINR(it.amountInr)}</span>
            <span className={cn('t-micro', it.state === 'overdue' ? 'font-bold text-danger' : 'text-ink-3')}>
              {it.state === 'autopay' ? 'Autopay' : it.inDays < 0 ? 'Overdue' : it.inDays === 0 ? 'Today' : `In ${it.inDays} days`}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
