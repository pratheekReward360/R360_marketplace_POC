'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { AhaBar } from './aha-bar';
import { BurgundyCard } from './burgundy-card';

const CHIPS = ['Best use of my points', 'Transfer to KrisFlyer', 'Pay my card bill with points'];

/** Web hero: copy + AHA! on the left; the member, her gifts and the Burgundy card on the right. */
export function HeroWeb() {
  return (
    <section className="relative hidden h-[600px] overflow-hidden lg:block">
      <Image src="/EdgeRewards3.0/assets/banners/edge_points_banner.webp" alt="" fill loading="eager" sizes="(min-width:1024px) 100vw, 1px" className="object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(58_8_32/.82)_0%,rgb(58_8_32/.35)_55%,rgb(58_8_32/0)_100%)]" />
      <div className="container-edge relative grid h-full grid-cols-[13fr_10fr] items-center gap-8 pb-16">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
          <span className="inline-flex items-center gap-2.5 rounded-full bg-white/12 py-1 pl-1 pr-3.5 ring-1 ring-white/25">
            <span className="rounded-full bg-white px-2 py-[3px] text-[12px] font-bold leading-[16px] text-burgundy">New</span>
            <span className="text-[13px] font-semibold text-white">EDGE REWARDS 3.0 · Progress with EDGE REWARDS</span>
          </span>
          <h1 className="mt-6 text-white">
            <span className="block text-[58px] font-light leading-none tracking-[-0.02em]">Welcome to the</span>
            <span className="block text-[84px] font-black italic leading-[1.05] tracking-[-0.03em]">EDGE World</span>
          </h1>
          <p className="mt-4 max-w-[540px] text-[18px] leading-relaxed text-white/86">Use your EDGE REWARD Points or EDGE Miles to fly, stay, shop, gift, pay bills and run your subscriptions. New deals every month.</p>
          <AhaBar className="mt-8 max-w-[600px]" onDark />
          <div className="mt-4 flex flex-wrap gap-2">
            {CHIPS.map((c) => (
              <Link key={c} href={`/aha?q=${encodeURIComponent(c)}`} transitionTypes={['nav-up']} className="rounded-full bg-white/10 px-3.5 py-2 text-[13px] font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm transition hover:bg-white/20">
                {c}
              </Link>
            ))}
          </div>
        </motion.div>
        <div className="relative h-full">
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} className="absolute bottom-0 right-0 h-[540px] w-[560px] lg:max-xl:h-[432px] lg:max-xl:w-[448px]">
            <Image src="/EdgeRewards3.0/assets/banners/best_rewards.webp" alt="An Axis Burgundy member with her rewards" fill loading="eager" sizes="560px" className="object-contain object-right-bottom" />
          </motion.div>
          <BurgundyCard className="absolute bottom-[96px] left-[-36px] z-10 lg:max-xl:left-[24px] lg:max-xl:[zoom:.8]" />
        </div>
      </div>
    </section>
  );
}

/** Phone hero: one rich card with greeting, the Burgundy card and AHA!. */
export function HeroPhone() {
  return (
    <section className="px-4 pt-3 lg:hidden">
      <div className="relative overflow-hidden rounded-[24px] bg-burgundy-deep shadow-raised">
        <Image src="/EdgeRewards3.0/assets/banners/edge_points_banner_mobile.webp" alt="" fill loading="eager" sizes="92vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(58_8_32/.25),rgb(58_8_32/.7))]" />
        <div className="relative px-5 pb-5 pt-5">
          <div className="grid grid-cols-[1fr_auto]">
            <div className="pt-1">
              <p className="text-[15px] font-semibold text-white/85">Hi Aarav</p>
              <h1 className="mt-1 text-white">
                <span className="block whitespace-nowrap text-[26px] font-light leading-[1.1] max-xs:text-[22px]">Welcome to the</span>
                <span className="block whitespace-nowrap text-[34px] font-black max-xs:text-[28px] italic leading-[1.05] tracking-[-0.02em]">EDGE World</span>
              </h1>
            </div>
            <div className="relative -mr-5 -mt-5 h-[190px] w-[150px] max-[389px]:w-[120px] max-xs:w-[104px]">
              <Image src="/EdgeRewards3.0/assets/banners/best_rewards.webp" alt="" fill sizes="150px" className="object-contain object-right-bottom" />
            </div>
          </div>
          <BurgundyCard size="sm" tilt={-4} className="-mt-10 mb-5" />
          <AhaBar />
        </div>
      </div>
    </section>
  );
}

export function HeroSpacer({ className }: { className?: string }) {
  return <div className={cn('h-0', className)} />;
}
