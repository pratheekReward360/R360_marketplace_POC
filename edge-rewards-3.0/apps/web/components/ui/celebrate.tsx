'use client';

import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { cn } from '@/lib/cn';

const COLORS = ['#97144D', '#C80F55', '#FF86B5', '#F5B700', '#E8D6F2', '#ffffff'];

/** Brand confetti burst (respects reduced motion). */
export function burstConfetti() {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const base = { colors: COLORS, ticks: 220, gravity: 0.9, scalar: 0.95, zIndex: 300, disableForReducedMotion: true };
  confetti({ ...base, particleCount: 70, spread: 75, startVelocity: 48, origin: { x: 0.5, y: 0.35 } });
  setTimeout(() => {
    confetti({ ...base, particleCount: 40, angle: 60, spread: 60, origin: { x: 0, y: 0.6 } });
    confetti({ ...base, particleCount: 40, angle: 120, spread: 60, origin: { x: 1, y: 0.6 } });
  }, 180);
}

export function Confetti({ fire = true }: { fire?: boolean }) {
  useEffect(() => {
    if (fire) burstConfetti();
  }, [fire]);
  return null;
}

/** Animated success tick (draws itself), with a soft halo. */
export function SuccessTick({ size = 72, className }: { size?: number; className?: string }) {
  return (
    <div className={cn('relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-full bg-success/20"
        initial={{ scale: 0.6, opacity: 0.9 }}
        animate={{ scale: 1.45, opacity: 0 }}
        transition={{ duration: 1.1, delay: 0.35, ease: 'easeOut' }}
      />
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
        className="relative grid size-full place-items-center rounded-full bg-success shadow-[0_10px_24px_-8px_rgb(22_121_74/.55)]"
      >
        <svg viewBox="0 0 52 52" width={size * 0.5} height={size * 0.5}>
          <motion.path
            d="M14 27 l8 8 l16 -18"
            fill="none"
            stroke="#fff"
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: 0.15, duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </svg>
      </motion.div>
    </div>
  );
}
