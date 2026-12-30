'use client';

/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Gift, Plane, ReceiptIndianRupee as Receipt, ShieldCheck } from 'lucide-react';
import { AxisBlock, EdgeWordmark, VersionChip } from '@/components/shell/brand';

const PROPS = [
  { icon: Plane, title: 'Fly and stay', sub: 'Zero convenience fee on Travel EDGE' },
  { icon: Gift, title: 'Shop and gift', sub: '500+ products, 200+ voucher brands' },
  { icon: Receipt, title: 'Pay bills with points', sub: 'Card bill, utilities, subscriptions' },
];

/**
 * Sign-in frame (bare route, no app shell).
 * Web: brand panel on the left, the form on the right. Phone: Axis bar, a short brand band, the form.
 */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(480px,1fr)]">
      {/* Web brand panel: logo top, the member with her rewards on the right, headline and value props on the left */}
      <aside className="relative hidden overflow-hidden bg-burgundy-deep lg:flex lg:flex-col">
        <Image src="/EdgeRewards3.0/assets/banners/edge_points_banner.webp" alt="" fill loading="eager" sizes="60vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgb(58_8_32/.86)_0%,rgb(58_8_32/.55)_55%,rgb(58_8_32/.25)_100%)]" />
        <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} className="absolute bottom-0 right-[-3%] h-[58%] w-[50%]">
          <Image src="/EdgeRewards3.0/assets/banners/best_rewards.webp" alt="An Axis Burgundy member with her rewards" fill loading="eager" sizes="40vw" className="object-contain object-right-bottom" />
        </motion.div>
        <div className="relative flex items-center gap-4 px-14 pt-12">
          <img src="/EdgeRewards3.0/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-8" />
          <span className="h-8 w-px bg-white/35" />
          <EdgeWordmark white height={22} />
        </div>
        <div className="relative my-auto px-14 py-12">
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="text-white">
            <span className="block t-h1 font-light">Welcome to the</span>
            <span className="block t-hero font-black italic">EDGE World</span>
          </motion.h1>
          <p className="mt-4 max-w-[420px] t-body-l text-white/85">One login with your Axis Bank mobile number. One{'\u00a0'}points{'\u00a0'}balance for everything you love.</p>
          <ul className="mt-10 flex max-w-[46%] flex-col gap-4">
            {PROPS.map((p, i) => (
              <motion.li key={p.title} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.06 }} className="flex items-center gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/25">
                  <p.icon className="size-[18px] text-white" />
                </span>
                <span className="min-w-0">
                  <span className="block t-body font-bold text-white">{p.title}</span>
                  <span className="block t-body-s text-white/75">{p.sub}</span>
                </span>
              </motion.li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form side */}
      <main className="flex min-h-dvh flex-col">
        <div className="flex h-14 items-center bg-white shadow-[0_1px_0_var(--color-line)] lg:hidden">
          <AxisBlock height={56} logoHeight={19} />
          <EdgeWordmark height={15} className="ml-0.5" />
          <VersionChip className="ml-2 max-xs:hidden" />
        </div>
        {/* Phone brand band */}
        <div className="relative mx-4 mt-4 overflow-hidden rounded-xl bg-burgundy-deep lg:hidden">
          <Image src="/EdgeRewards3.0/assets/banners/edge_points_banner_mobile.webp" alt="" fill loading="eager" sizes="92vw" className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(58_8_32/.25),rgb(58_8_32/.75))]" />
          <div className="relative grid grid-cols-[1fr_auto] px-5 pt-5">
            <h1 className="pb-5 text-white">
              <span className="block t-h2 font-light">Welcome to the</span>
              <span className="block t-h1 font-black italic">EDGE World</span>
            </h1>
            <div className="relative -mr-4 h-[120px] w-[104px] self-end">
              <Image src="/EdgeRewards3.0/assets/banners/best_rewards.webp" alt="" fill loading="eager" sizes="104px" className="object-contain object-right-bottom" />
            </div>
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-start px-4 pb-8 pt-8 lg:justify-center lg:px-16 lg:py-12">
          <div className="mx-auto w-full max-w-[420px]">{children}</div>
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-[max(20px,env(safe-area-inset-bottom))] t-caption text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-success" /> Secured by Axis Bank
          </span>
          <Link href="/legal/terms" className="tap-target hover:text-ink">
            Terms
          </Link>
          <Link href="/legal/privacy" className="tap-target hover:text-ink">
            Privacy
          </Link>
          <Link href="/help/account" className="tap-target hover:text-ink">
            Help
          </Link>
        </footer>
      </main>
    </div>
  );
}

export const PENDING_KEY = 'edge3.auth.pending';
export type Pending = { requestId: string; maskedMobile: string; resendInSec: number; expiresInSec: number; sentAt: number; login: string };

export function readPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as Pending) : null;
  } catch {
    return null;
  }
}
export function writePending(p: Pending | null) {
  try {
    if (p) sessionStorage.setItem(PENDING_KEY, JSON.stringify(p));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {}
}

/** Only follow same-site paths after sign-in. */
export function safeNext(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/';
  return next;
}
