'use client';

/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { motion } from 'motion/react';
import { fmtINR, fmtNum } from '@edge/core';
import { useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { CARD_ART } from '@/components/commerce/card-art';
import { AnimatedNumber, Coin } from '@/components/ui';

/**
 * The member's Burgundy card as the hero object (design-review fix #13): a real card shape with
 * deep burgundy, a moving sheen, the Axis mark, live points and miles.
 */
export function BurgundyCard({ className, size = 'lg', tilt = -6 }: { className?: string; size?: 'sm' | 'lg' | 'hero'; tilt?: number }) {
  const { data: w } = useWallet();
  const lg = size !== 'sm';
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, rotate: tilt - 4 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 160, damping: 20, delay: 0.15 }}
      whileHover={{ rotate: tilt + 2, y: -4 }}
      className={cn('relative', className)}
    >
      <Link
        href="/points"
        aria-label={`Your EDGE REWARD Points: ${w ? fmtNum(w.points) : ''}`}
        className={cn(
          'relative block aspect-[1.586] overflow-hidden rounded-[18px] text-white shadow-[0_30px_60px_-20px_rgb(40_4_20/.65),0_8px_18px_-6px_rgb(40_4_20/.4)] ring-1 ring-white/15',
          size === 'hero' ? 'w-[372px] xl:w-[440px]' : lg ? 'w-[372px] max-w-full' : 'w-[260px]',
        )}
        style={{ background: CARD_ART.burgundy }}
      >
        {/* guilloché lines */}
        <svg className="absolute inset-0 h-full w-full opacity-[.13]" viewBox="0 0 372 234" preserveAspectRatio="none" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M-20 ${40 + i * 14} C 90 ${-10 + i * 16}, 230 ${120 + i * 9}, 400 ${30 + i * 15}`} fill="none" stroke="#fff" strokeWidth="0.8" />
          ))}
        </svg>
        {/* moving sheen */}
        <motion.div
          aria-hidden
          className="absolute -inset-y-10 w-24 rotate-[18deg] bg-gradient-to-r from-transparent via-white/25 to-transparent"
          initial={{ x: -160 }}
          animate={{ x: 520 }}
          transition={{ duration: 2.4, delay: 1, repeat: Infinity, repeatDelay: 6, ease: 'easeInOut' }}
        />
        <div className={cn('relative flex h-full flex-col', lg ? 'p-6 max-[359px]:p-5' : 'p-4')}>
          <div className="flex items-start justify-between">
            <img src="/EdgeStore/assets/brand/axis_logo_white.svg" alt="Axis Bank" className={lg ? 'h-6' : 'h-[18px]'} />
            <span className={cn('font-black italic tracking-[0.18em] text-white/90', lg ? 'text-[13px]' : 'text-[12px] tracking-[0.12em]')}>BURGUNDY</span>
          </div>
          <div className="mt-auto">
            <p className={cn('font-semibold uppercase tracking-[0.14em] text-white/70', lg ? 'text-[12px]' : 'text-[12px] tracking-[0.08em]')}>EDGE REWARD Points</p>
            <p className={cn('mt-1 flex items-center gap-2 font-bold leading-none', lg ? 'text-[40px]' : 'text-[28px]')}>
              <Coin size={lg ? 30 : 22} />
              {w ? <AnimatedNumber value={w.points} /> : <span className="opacity-60">—</span>}
            </p>
            <div className={cn('mt-3 flex flex-wrap items-end justify-between gap-x-3 text-white/80', lg ? 'text-[13px]' : 'text-[12px]')}>
              <span>
                Worth <b className="text-white">{w ? fmtINR(w.worthInr) : '—'}</b> · <b className="text-white">{w ? fmtNum(w.miles) : '—'}</b> EDGE Miles
              </span>
              {lg && <span className="font-bold tracking-[0.06em] text-white/90">AARAV KAPOOR</span>}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
