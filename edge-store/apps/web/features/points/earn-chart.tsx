'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { wallet } from '@edge/api';
import { fmtINR, fmtNum, pointsToInr } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Card, ErrorState, Skeleton } from '@/components/ui';

/**
 * Points earned per month. One series, so no legend: the header names it and carries the
 * selected month's number (tap or hover a column to change it). Columns are capped at 24px,
 * square at the baseline with a 4px rounded cap; one hairline grid on clean ticks; the selected
 * month is burgundy, the rest a lighter step of the same hue.
 */
export function EarnChart({ className }: { className?: string }) {
  const { data, isPending, error, refetch } = useApi(wallet.earnings);
  const [sel, setSel] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  if (error)
    return (
      <Card className={cn('p-5 lg:p-6', className)}>
        <ErrorState error={error} onRetry={refetch} className="py-6" />
      </Card>
    );

  const months = data?.months ?? [];
  const last = months.length - 1;
  const active = sel ?? last;
  const m = months[active];
  const prev = months[active - 1];
  const delta = m && prev ? m.points - prev.points : null;
  const avg = months.length ? Math.round(months.reduce((a, x) => a + x.points, 0) / months.length) : 0;

  return (
    <Card className={cn('p-5 lg:p-6', className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="t-eyebrow text-ink-3">Earned · last 6 months</p>
          {isPending || !m ? (
            <Skeleton className="mt-2 h-9 w-40" />
          ) : (
            <>
              <p className="mt-1.5 flex items-baseline gap-1.5 t-stat-l leading-none text-ink" aria-live="polite">
                {fmtNum(m.points)}
                <span className="t-body-s font-semibold text-ink-3">pts</span>
              </p>
              <p className="mt-2 t-body-s text-ink-2">
                {active === last ? 'This month' : fullMonth(m.month)}
                {delta !== null && (
                  <>
                    {' · '}
                    <span className="font-bold text-ink">
                      {delta >= 0 ? '+' : '−'}
                      {fmtNum(Math.abs(delta))}
                    </span>{' '}
                    vs {prev!.month}
                  </>
                )}
              </p>
            </>
          )}
        </div>
        {!isPending && (
          <div className="shrink-0 text-right">
            <p className="t-caption text-ink-3">6-month average</p>
            <p className="t-num mt-0.5 t-body font-bold text-ink">{fmtNum(avg)}</p>
          </div>
        )}
      </div>

      {isPending ? (
        <Skeleton className="mt-6 h-[168px] w-full lg:h-[188px]" />
      ) : (
        <Columns months={months} active={active} hover={hover} onHover={setHover} onSelect={setSel} />
      )}
    </Card>
  );
}

const fullMonth = (short: string) => {
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return names.find((n) => n.startsWith(short.slice(0, 3))) ?? short;
};

function niceTicks(max: number) {
  const raw = max / 3;
  const pow = 10 ** Math.floor(Math.log10(Math.max(1, raw)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= raw) ?? pow * 10;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

function Columns({ months, active, hover, onHover, onSelect }: { months: { month: string; points: number }[]; active: number; hover: number | null; onHover: (i: number | null) => void; onSelect: (i: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [grown, setGrown] = useState(false);
  const id = useId();
  // Grow the columns once, after the first paint at the real width (a resize never replays it).
  useEffect(() => {
    if (!w || grown) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(r);
  }, [w, grown]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const H = 188;
  const top = 14;
  const bottom = 28; // month labels
  const left = 44; // y ticks
  const plotH = H - top - bottom;
  const ticks = niceTicks(Math.max(...months.map((x) => x.points), 1));
  const maxTick = ticks[ticks.length - 1]!;
  const plotW = Math.max(0, w - left);
  const slot = months.length ? plotW / months.length : 0;
  const barW = Math.min(24, slot * 0.5);
  const y = (v: number) => top + plotH - (v / maxTick) * plotH;
  const x = (i: number) => left + slot * i + slot / 2;

  const bar = (i: number, v: number) => {
    const h = Math.max(2, (v / maxTick) * plotH);
    const r = Math.min(4, h / 2, barW / 2);
    const x0 = x(i) - barW / 2;
    const y0 = top + plotH - h;
    return `M${x0},${top + plotH} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + barW - r} Q${x0 + barW},${y0} ${x0 + barW},${y0 + r} V${top + plotH} Z`;
  };

  const tip = hover !== null ? months[hover] : null;

  return (
    <div
      ref={wrap}
      className="relative mt-5 select-none"
      onPointerLeave={() => onHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onSelect(Math.max(0, active - 1));
        if (e.key === 'ArrowRight') onSelect(Math.min(months.length - 1, active + 1));
      }}
    >
      {w > 0 && (
        <svg width={w} height={H} role="group" aria-labelledby={`${id}-t`} className="block overflow-visible">
          <title id={`${id}-t`}>{`Points earned per month: ${months.map((m) => `${m.month} ${fmtNum(m.points)}`).join(', ')}`}</title>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} shapeRendering="crispEdges" />
              <text x={left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 t-num t-micro">
                {t >= 1000 ? `${t / 1000}k` : t}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const on = i === active;
            const hot = i === hover;
            return (
              <g key={m.month}>
                <path
                  d={bar(i, m.points)}
                  style={{
                    transformOrigin: `0px ${top + plotH}px`,
                    transformBox: 'view-box',
                    transform: grown ? 'scaleY(1)' : 'scaleY(0)',
                    transition: `transform 640ms var(--ease-edge) ${i * 45}ms, fill 150ms`,
                  }}
                  fill={on ? 'var(--color-burgundy)' : hot ? '#D78BAB' : '#EBC6D6'}
                />
                <text x={x(i)} y={H - 8} textAnchor="middle" className={cn('t-micro', on ? 'fill-ink font-bold' : 'fill-ink-3')}>
                  {m.month}
                </text>
                {/* Hit target: the whole column slot, not just the painted bar */}
                <rect
                  x={left + slot * i}
                  y={0}
                  width={slot}
                  height={H}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${m.month}: ${fmtNum(m.points)} points`}
                  aria-pressed={on}
                  className="cursor-pointer outline-none focus-visible:fill-ink/5"
                  onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(i)}
                  onPointerDown={() => onSelect(i)}
                  onFocus={() => onSelect(i)}
                />
              </g>
            );
          })}
        </svg>
      )}
      {tip && hover !== null && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md bg-ink px-3 py-2 text-white shadow-overlay"
          style={{ left: Math.min(Math.max(x(hover), 70), w - 70), top: Math.max(0, y(tip.points) - 12) }}
          role="status"
        >
          <p className="whitespace-nowrap t-body font-bold t-num">{fmtNum(tip.points)} pts</p>
          <p className="whitespace-nowrap t-micro text-white/75">
            {fullMonth(tip.month)} · worth {fmtINR(pointsToInr(tip.points))}
          </p>
        </div>
      )}
    </div>
  );
}
