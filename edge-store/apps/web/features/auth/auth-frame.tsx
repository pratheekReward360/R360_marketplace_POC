'use client';

/* eslint-disable @next/next/no-img-element */
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { CreditCard, ShieldCheck, ShoppingBag, Sparkles } from 'lucide-react';
import { AxisBlock, StoreWordmark } from '@/components/shell/brand';

const PROPS = [
  { icon: ShoppingBag, title: 'Shop the Reward Store', sub: 'Phones to toys, delivered to you' },
  { icon: Sparkles, title: 'Ask AHA!', sub: 'Finds the best use of your points' },
  { icon: CreditCard, title: 'Points + Pay', sub: 'Short on points? Pay the rest by card' },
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
        <Image src="/EdgeStore/assets/banners/edge_points_banner.webp" alt="" fill loading="eager" sizes="60vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgb(58_8_32/.86)_0%,rgb(58_8_32/.55)_55%,rgb(58_8_32/.25)_100%)]" />
        <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} className="absolute bottom-0 right-[-3%] h-[58%] w-[50%]">
          <Image src="/EdgeStore/assets/banners/best_rewards.webp" alt="An Axis Burgundy member with her rewards" fill loading="eager" sizes="40vw" className="object-contain object-right-bottom" />
        </motion.div>
        <div className="relative flex items-center gap-4 px-14 pt-12">
          <img src="/EdgeStore/assets/brand/axis_logo_white.svg" alt="Axis Bank" className="h-8" />
          <span className="h-8 w-px bg-white/35" />
          <StoreWordmark white height={19} />
        </div>
        <div className="relative my-auto px-14 py-12">
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} className="text-white">
            <span className="block t-h1 font-light">Welcome to the</span>
            <span className="block t-hero font-black italic">EDGE World</span>
          </motion.h1>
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
          <StoreWordmark height={14} className="ml-0.5" />
        </div>
        {/* Phone brand band */}
        <div className="relative mx-4 mt-4 overflow-hidden rounded-xl bg-burgundy-deep lg:hidden">
          <Image src="/EdgeStore/assets/banners/edge_points_banner_mobile.webp" alt="" fill loading="eager" sizes="92vw" className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(58_8_32/.25),rgb(58_8_32/.75))]" />
          <div className="relative grid grid-cols-[1fr_auto] px-5 pt-5">
            <h1 className="pb-5 text-white">
              <span className="block t-h2 font-light">Welcome to the</span>
              <span className="block t-h1 font-black italic">EDGE World</span>
            </h1>
            <div className="relative -mr-4 h-[120px] w-[104px] self-end">
              <Image src="/EdgeStore/assets/banners/best_rewards.webp" alt="" fill loading="eager" sizes="104px" className="object-contain object-right-bottom" />
            </div>
          </div>
        </div>
        <div className="flex flex-1 flex-col justify-start px-4 pb-8 pt-8 lg:justify-center lg:px-16 lg:py-12">
          <div className="mx-auto w-full max-w-[420px]">{children}</div>
        </div>
        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-[max(20px,var(--safe-b))] t-caption text-ink-3">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-success" /> Secured by Axis Bank
          </span>
          <Link href="/legal/terms" className="hover:text-ink">
            Terms
          </Link>
          <Link href="/legal/privacy" className="hover:text-ink">
            Privacy
          </Link>
          <Link href="/help/account" className="hover:text-ink">
            Help
          </Link>
        </footer>
      </main>
    </div>
  );
}

export const PENDING_KEY = 'edgestore.auth.pending';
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
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/store';
  return next;
}
