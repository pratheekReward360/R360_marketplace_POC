'use client';

import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import type { aha } from '@edge/api';
import { cn } from '@/lib/cn';

const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const settle = (steps: aha.Step[]) => steps.map((s) => (s.state === 'running' ? { ...s, state: 'skipped' as const, detail: 'Not finished' } : s));

function StepIcon({ state }: { state: aha.Step['state'] }) {
  if (state === 'running') return <Loader2 className="size-4 shrink-0 animate-spin text-burgundy" aria-label="Working" />;
  if (state === 'failed') return <span className="grid size-4 shrink-0 place-items-center rounded-full bg-danger text-white"><X className="size-3" strokeWidth={3} /></span>;
  if (state === 'skipped') return <span className="size-4 shrink-0 rounded-full ring-1 ring-inset ring-line-strong" />;
  return (
    <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="grid size-4 shrink-0 place-items-center rounded-full bg-burgundy text-white">
      <Check className="size-3" strokeWidth={3.2} />
    </motion.span>
  );
}

function StepLine({ s, dense }: { s: aha.Step; dense?: boolean }) {
  return (
    <motion.li layout="position" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={cn('flex items-start gap-2.5', dense ? 'py-0.5' : 'py-1')}>
      <span className="mt-0.5">
        <StepIcon state={s.state} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block t-body-s', s.state === 'running' ? 'font-semibold text-ink' : s.state === 'failed' ? 'font-semibold text-danger' : 'text-ink-2')}>{s.label}</span>
        {s.detail && <span className="block t-caption text-ink-3">{s.detail}</span>}
      </span>
    </motion.li>
  );
}

/**
 * Inline trace of what AHA! is doing (design review: a light trace, not another bubble).
 * Phone: the full list while it runs. Web: just the current step (the panel has the full list).
 * Afterwards it folds into one line: "Checked 5 things · 4.8s".
 */
export function StepTrace({ steps: raw, running, durationMs, stopped }: { steps: aha.Step[]; running: boolean; durationMs: number | null; stopped?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!raw.length) return null;
  // A step still "running" in a reply that isn't live any more was cut off: show it as not finished.
  const steps = running ? raw : settle(raw);
  const current = [...steps].reverse().find((s) => s.state === 'running') ?? steps[steps.length - 1]!;
  const failed = steps.some((s) => s.state === 'failed');
  if (running) {
    return (
      <div aria-live="polite">
        <ul className="lg:hidden">
          {steps.map((s) => (
            <StepLine key={s.id} s={s} dense />
          ))}
        </ul>
        <ul className="hidden lg:block">
          <AnimatePresence mode="popLayout" initial={false}>
            <StepLine key={current.id + current.state} s={current} dense />
          </AnimatePresence>
          <li className="pl-[26px] t-micro text-ink-3">
            Step {steps.indexOf(current) + 1} · full checklist in the panel
          </li>
        </ul>
      </div>
    );
  }
  const total = durationMs ?? steps.reduce((a, s) => a + (s.durationMs ?? 0), 0);
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="tap-target -ml-1 inline-flex min-h-8 items-center gap-2 rounded-full px-1 py-1 t-caption font-semibold text-ink-3 hover:text-ink-2">
        <span className={cn('grid size-4 place-items-center rounded-full text-white', failed ? 'bg-danger' : stopped ? 'bg-ink-3' : 'bg-success')}>
          {failed || stopped ? <X className="size-3" strokeWidth={3} /> : <Check className="size-3" strokeWidth={3.2} />}
        </span>
        {failed
          ? `Step ${steps.findIndex((s) => s.state === 'failed') + 1} of ${steps.length} failed`
          : stopped
            ? `Stopped after ${plural(steps.filter((s) => s.state === 'done').length, 'step')}`
            : `Checked ${plural(steps.length, 'thing')}`}
        {total > 0 && <span className="font-normal">· {secs(total)}</span>}
        <ChevronDown className={cn('size-3.5 transition-transform', open && 'rotate-180')} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pl-0.5 pt-1">
            {steps.map((s) => (
              <StepLine key={s.id} s={s} dense />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Web panel checklist: every step with its result and time. */
export function StepChecklist({ steps: raw, running, durationMs, title, bare }: { steps: aha.Step[]; running: boolean; durationMs: number | null; title?: string; bare?: boolean }) {
  if (!raw.length) return null;
  const steps = running ? raw : settle(raw);
  const done = steps.filter((s) => s.state === 'done').length;
  return (
    <section aria-label={bare ? 'What AHA! is doing' : undefined}>
      <div className={cn('mb-2 flex items-baseline justify-between gap-3', bare && 'sr-only')}>
        <p className="t-eyebrow text-ink-3">{title ?? (running ? 'Working on it' : 'How AHA! got here')}</p>
        <p className="t-num t-caption text-ink-3">
          {running ? `${done} of ${steps.length}` : `${steps.length} ${steps.length === 1 ? 'step' : 'steps'}${durationMs ? ` · ${secs(durationMs)}` : ''}`}
        </p>
      </div>
      <ul className="space-y-0.5">
        {steps.map((s) => (
          <li key={s.id} className="flex items-start gap-3 py-1.5">
            <span className="mt-0.5">
              <StepIcon state={s.state} />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block t-body-s', s.state === 'running' ? 'font-bold text-ink' : s.state === 'failed' ? 'font-semibold text-danger' : 'font-semibold text-ink')}>{s.label}</span>
              {s.detail && <span className="block t-caption text-ink-2">{s.detail}</span>}
            </span>
            {s.durationMs !== null && s.state !== 'running' && <span className="t-num shrink-0 t-micro text-ink-3">{secs(s.durationMs)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
