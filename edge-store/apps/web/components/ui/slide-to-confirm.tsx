'use client';

import { animate, motion, useMotionValue, useTransform } from 'motion/react';
import { ArrowRight, Check, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Slide to pay. Drag the knob to the end (or press Enter / tap the knob twice) to confirm.
 * The label sits to the right of the knob, so the knob never covers it (design-review fix #2).
 */
export function SlideToConfirm({
  label,
  sublabel,
  onConfirm,
  busy,
  waiting,
  disabled,
  className,
  size = 'lg',
}: {
  label: string;
  sublabel?: string;
  onConfirm: () => void | Promise<void>;
  busy?: boolean;
  /** Shown instead of "Processing…" while the flow waits on the customer (e.g. an OTP sheet is open). */
  waiting?: string;
  disabled?: boolean;
  className?: string;
  size?: 'md' | 'lg';
}) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [max, setMax] = useState(0);
  const [done, setDone] = useState(false);
  const knob = size === 'lg' ? 52 : 44;
  const pad = 4;
  const fill = useTransform(x, (v) => v + knob + pad);
  const labelOpacity = useTransform(x, [0, Math.max(1, max * 0.6)], [1, 0]);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMax(el.clientWidth - knob - pad * 2));
    ro.observe(el);
    return () => ro.disconnect();
  }, [knob]);

  useEffect(() => {
    if (!busy && done) {
      // Payment finished or failed: return the knob.
      const t = setTimeout(() => {
        setDone(false);
        animate(x, 0, { type: 'spring', stiffness: 420, damping: 36 });
      }, 400);
      return () => clearTimeout(t);
    }
  }, [busy, done, x]);

  const confirm = async () => {
    if (disabled || busy || done) return;
    setDone(true);
    animate(x, max, { type: 'spring', stiffness: 500, damping: 40 });
    if (navigator.vibrate) navigator.vibrate(12);
    await onConfirm();
  };

  return (
    <div
      ref={track}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={`${label}. Slide or press Enter to confirm`}
      aria-disabled={disabled}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), confirm())}
      className={cn(
        'relative w-full select-none overflow-hidden rounded-full bg-gradient-to-r from-burgundy to-cta shadow-cta outline-none focus-visible:ring-[3px] focus-visible:ring-pink focus-visible:ring-offset-2',
        size === 'lg' ? 'h-[60px]' : 'h-[52px]',
        disabled && 'opacity-50 grayscale-[30%]',
        className,
      )}
    >
      <motion.div className="absolute inset-y-0 left-0 rounded-full bg-white/12" style={{ width: fill }} />
      <motion.div style={{ opacity: labelOpacity, paddingLeft: knob + pad + 12 }} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pr-5 text-center text-white">
        <span className="truncate text-[16px] font-bold leading-tight">{label}</span>
        {sublabel && <span className="truncate text-[12px] font-semibold text-white/75">{sublabel}</span>}
      </motion.div>
      {done && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 pr-16 text-[15px] font-bold text-white">
          {busy && waiting ? <ShieldCheck className="size-5" /> : busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />}
          {busy ? (waiting ?? 'Processing…') : 'Done'}
        </div>
      )}
      <span role="status" className="sr-only">
        {done ? (busy ? (waiting ?? 'Processing') : 'Done') : ''}
      </span>
      {/* The track is the control; the knob is only what the finger drags. */}
      <motion.span
        aria-hidden
        drag={disabled || busy || done ? false : 'x'}
        dragConstraints={{ left: 0, right: max }}
        dragElastic={0.02}
        dragMomentum={false}
        style={{ x, width: knob, height: knob, top: pad, left: pad }}
        onDoubleClick={confirm}
        onDragEnd={() => {
          if (x.get() > max * 0.82) confirm();
          else animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 });
        }}
        className="absolute grid cursor-grab place-items-center rounded-full bg-white text-burgundy shadow-[0_4px_14px_rgb(74_10_38/.35)] active:cursor-grabbing"
      >
        <ArrowRight className="size-6" strokeWidth={2.4} />
      </motion.span>
    </div>
  );
}
