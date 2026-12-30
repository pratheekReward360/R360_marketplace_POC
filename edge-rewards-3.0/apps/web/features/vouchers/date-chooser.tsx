'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { isoDay } from '@edge/core';
import { cn } from '@/lib/cn';
import { Button, Chip, ChipRow, IconButton, Sheet } from '@/components/ui';

/**
 * In-kit date chooser for scheduling a gift: quick chips (Tomorrow, the coming weekend) and
 * "Pick a date", which opens a one-month calendar sheet. Dates are ISO days (YYYY-MM-DD), local time.
 * Only rendered after mount (needs "today"), so nothing here runs during the prerender.
 */

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12);
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const dayLabel = (iso: string) => parse(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
// One calendar convention across the app (as Flights): weeks start on Sunday.
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function DateChooser({ value, onChange, min, max, error }: { value: string; onChange: (iso: string) => void; min: string; max: string; error?: string }) {
  const [open, setOpen] = useState(false);
  const quick = useMemo(() => {
    const first = parse(min);
    const out: { iso: string; label: string }[] = [{ iso: min, label: 'Tomorrow' }];
    // the coming Saturday and Sunday (skipping tomorrow if it is one of them)
    for (let i = 1; i <= 8 && out.length < 3; i++) {
      const d = addDays(first, i);
      if (d.getDay() === 6 || d.getDay() === 0) out.push({ iso: isoDay(d), label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) });
    }
    return out.filter((q) => q.iso <= max);
  }, [min, max]);
  const custom = value && !quick.some((q) => q.iso === value);

  return (
    <div>
      <p className="mb-2 t-body-s font-semibold text-ink-2">Send on</p>
      <ChipRow className="-mx-5 px-5 lg:mx-0 lg:px-0">
        {quick.map((q) => (
          <Chip key={q.iso} selected={value === q.iso} onClick={() => onChange(q.iso)}>
            {q.label}
          </Chip>
        ))}
        <Chip selected={!!custom} onClick={() => setOpen(true)} icon={<CalendarDays className="size-4" />}>
          {custom ? dayLabel(value) : 'Pick a date'}
        </Chip>
      </ChipRow>
      {error ? <p className="mt-2 t-caption text-danger">{error}</p> : value ? <p className="mt-2 t-caption text-ink-3">Arrives {dayLabel(value)} at 9:00 AM. You pay today.</p> : <p className="mt-2 t-caption text-ink-3">Any day from tomorrow up to 90 days ahead.</p>}
      <CalendarSheet open={open} onOpenChange={setOpen} value={value} min={min} max={max} onPick={onChange} />
    </div>
  );
}

function CalendarSheet({ open, onOpenChange, value, min, max, onPick }: { open: boolean; onOpenChange: (v: boolean) => void; value: string; min: string; max: string; onPick: (iso: string) => void }) {
  const start = parse(value || min);
  const [month, setMonth] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [draft, setDraft] = useState(value);
  const minD = parse(min);
  const maxD = parse(max);
  const canPrev = month.y > minD.getFullYear() || month.m > minD.getMonth();
  const canNext = month.y < maxD.getFullYear() || month.m < maxD.getMonth();
  const shift = (n: number) => setMonth(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));

  const first = new Date(month.y, month.m, 1, 12);
  const lead = first.getDay(); // Sunday-first
  const days = new Date(month.y, month.m + 1, 0).getDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => isoDay(new Date(month.y, month.m, i + 1, 12)))];
  const todayIso = isoDay(addDays(minD, -1));

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setDraft(value);
        onOpenChange(v);
      }}
      size="sm"
      title="Pick a date"
      description="We send the gift at 9:00 AM on the day."
      footer={
        <Button
          full
          size="lg"
          disabled={!draft}
          onClick={() => {
            onPick(draft);
            onOpenChange(false);
          }}
        >
          {draft ? `Send on ${dayLabel(draft)}` : 'Pick a date'}
        </Button>
      }
    >
      <div className="flex items-center justify-between">
        <IconButton label="Previous month" onClick={() => shift(-1)} disabled={!canPrev} className="disabled:opacity-30">
          <ChevronLeft className="size-5" />
        </IconButton>
        <p className="t-h4 text-ink" aria-live="polite">
          {first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
        </p>
        <IconButton label="Next month" onClick={() => shift(1)} disabled={!canNext} className="disabled:opacity-30">
          <ChevronRight className="size-5" />
        </IconButton>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center">
        {WEEK.map((d) => (
          <span key={d} className="pb-2 t-micro font-semibold text-ink-3">
            {d}
          </span>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <span key={`x${i}`} />;
          const off = iso < min || iso > max;
          const on = iso === draft;
          return (
            <span key={iso} className="grid place-items-center py-0.5">
              <button
                type="button"
                disabled={off}
                aria-pressed={on}
                aria-label={dayLabel(iso)}
                onClick={() => setDraft(iso)}
                className={cn(
                  't-num grid size-11 place-items-center rounded-full text-[15px] font-semibold transition',
                  on ? 'bg-burgundy text-white shadow-cta' : off ? 'cursor-not-allowed text-ink-3/40' : 'text-ink hover:bg-blush',
                  iso === todayIso && !on && 'ring-1 ring-inset ring-line-strong',
                )}
              >
                {Number(iso.slice(8))}
              </button>
            </span>
          );
        })}
      </div>
    </Sheet>
  );
}
