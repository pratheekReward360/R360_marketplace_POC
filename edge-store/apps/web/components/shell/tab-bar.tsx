'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { LayoutGrid, Package, ShoppingBag, Wallet } from 'lucide-react';
import { cn } from '@/lib/cn';
import { AhaOrb } from '@/components/ui';

const TABS = [
  { href: '/store', label: 'Store', icon: ShoppingBag, match: (p: string) => p === '/store' },
  { href: '/store/categories', label: 'Categories', icon: LayoutGrid, match: (p: string) => p.startsWith('/store/categories') },
  { href: '/aha', label: 'Ask AHA!', icon: null, match: () => false },
  { href: '/orders', label: 'Orders', icon: Package, match: (p: string) => p.startsWith('/orders') },
  { href: '/points', label: 'Points', icon: Wallet, match: (p: string) => p.startsWith('/points') },
];

/**
 * Phone tab bar (design-review fix #5): one outline icon style, all labels on one baseline,
 * only the active tab is burgundy — the AHA! orb is raised but its label stays neutral.
 * A soft scrim above it keeps content from running into the bar.
 */
export function TabBar() {
  const pathname = usePathname();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-(--floor) z-50 lg:hidden" style={{ viewTransitionName: 'tab-bar' }}>
      <div className="bg-gradient-to-t from-canvas from-45% to-canvas/0 px-3 pb-[max(10px,var(--safe-b))] pt-7">
        <nav aria-label="Tabs" className="pointer-events-auto mx-auto flex h-[64px] max-w-[560px] items-stretch rounded-[22px] bg-white/95 px-1 shadow-[0_8px_28px_-8px_rgb(74_10_38/.28)] ring-1 ring-line backdrop-blur-md">
          {TABS.map((t) => {
            const on = t.match(pathname);
            const isAha = t.icon === null;
            return (
              <Link
                key={t.href}
                href={t.href}
                transitionTypes={isAha ? ['nav-up'] : undefined}
                aria-current={on ? 'page' : undefined}
                className="relative flex flex-1 flex-col items-center justify-end pb-2 active:scale-95"
                onClick={() => navigator.vibrate?.(6)}
              >
                {isAha ? (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-full p-1 ring-4 ring-canvas">
                    <AhaOrb size={50} glow />
                  </span>
                ) : (
                  <span className="relative mb-1 grid h-7 place-items-center">
                    {on && <motion.span layoutId="tab-pill" className="absolute -inset-x-3.5 -inset-y-0.5 rounded-full bg-blush" />}
                    <t.icon className={cn('relative size-[22px]', on ? 'text-burgundy' : 'text-ink-3')} strokeWidth={on ? 2.4 : 2} />
                  </span>
                )}
                <span className={cn('text-[12px] leading-none', on ? 'font-bold text-burgundy' : 'font-semibold text-ink-3')}>{t.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
