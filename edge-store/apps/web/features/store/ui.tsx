'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Heart, LayoutGrid, RotateCcw, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { fmtNum } from '@edge/core';
import { useLiveCart } from './hooks';
import { cn } from '@/lib/cn';
import { Coin } from '@/components/ui';

type PhoneAction = { icon: ReactNode; label: string; href?: string; onClick?: () => void };

/** Cart icon with the live count (12px badge). */
function CartIcon({ count }: { count: number }) {
  return (
    <span className="relative grid place-items-center">
      <ShoppingBag />
      {count > 0 && (
        <motion.span key={count} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute -right-2.5 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[12px] font-bold leading-none text-white ring-2 ring-canvas">
          {count}
        </motion.span>
      )}
    </span>
  );
}

/** Phone header actions for store pages (PageHeader `phoneActions`): all categories, wishlist, cart with live count. */
export function useStorePhoneActions({ browse = true, wishlist = true, extra = [] }: { browse?: boolean; wishlist?: boolean; extra?: PhoneAction[] } = {}): PhoneAction[] {
  const { data } = useLiveCart();
  const n = data?.count ?? 0;
  return [...extra, ...(browse ? [{ icon: <LayoutGrid />, label: 'All categories', href: '/store/categories' }] : []), ...(wishlist ? [{ icon: <Heart />, label: 'Wishlist', href: '/store/wishlist' }] : []), { icon: <CartIcon count={n} />, label: `Cart, ${n} item${n === 1 ? '' : 's'}`, href: '/cart' }];
}

/**
 * Phone: a floating "n items · total" pill that opens the cart. Sits above the tab bar on section
 * roots and at the bottom elsewhere. Hidden on web (the header bag shows the count).
 */
export function CartFloat({ aboveTabBar }: { aboveTabBar?: boolean }) {
  const { data } = useLiveCart();
  const pathname = usePathname();
  // Above the tab bar it waits until the first rail has scrolled by, so the top of the page keeps one bottom bar.
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!aboveTabBar) return;
    const on = () => setPast(window.scrollY > 640);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, [aboveTabBar]);
  const show = !!data?.count && pathname !== '/cart' && (!aboveTabBar || past);
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          className={cn('fixed inset-x-0 z-40 px-4 lg:hidden', aboveTabBar ? 'bottom-[calc(var(--tabbar-h)+8px+var(--floor))]' : 'bottom-[calc(16px+var(--safe-b)+var(--floor))]')}
        >
          <Link href="/cart" transitionTypes={['nav-forward']} className="mx-auto flex h-14 max-w-[560px] items-center gap-3 rounded-full bg-burgundy pl-2 pr-5 text-white shadow-[0_12px_28px_-10px_rgb(74_10_38/.6)] active:scale-[.98]">
            <span className="grid size-10 place-items-center rounded-full bg-white/15">
              <ShoppingBag className="size-5" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[15px] font-bold">
                {data!.count} item{data!.count === 1 ? '' : 's'} in your cart
              </span>
              <span className="flex items-center gap-1 text-[13px] text-white/85">
                <Coin size={14} /> <span className="t-num">{fmtNum(data!.subtotal.points)}</span> pts
              </span>
            </span>
            <span className="flex items-center gap-1 text-[15px] font-bold">
              View <ArrowRight className="size-4" />
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One quiet borderless row of promises (design review: no boxed trust tiles). */
export function TrustRow({ returnDays, warranty, className }: { returnDays: number; warranty: string | null; className?: string }) {
  const items = [
    { icon: Truck, label: 'Free delivery' },
    { icon: RotateCcw, label: returnDays ? `${returnDays}-day returns` : 'No returns' },
    ...(warranty ? [{ icon: ShieldCheck, label: /warranty/i.test(warranty) ? warranty : `${warranty.replace(/^(\d+) (year|month)s?$/, '$1-$2')} warranty` }] : []),
  ];
  return (
    <ul className={cn('grid auto-cols-fr grid-flow-col divide-x divide-line', className)}>
      {items.map(({ icon: I, label }) => (
        <li key={label} className="flex flex-col items-center gap-1.5 px-2 text-center">
          <I className="size-5 shrink-0 text-burgundy" />
          <span className="t-micro font-semibold text-ink-2">{label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Sub-heading inside a page (no italic accent). */
export function SubHeader({ title, action, className }: { title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4 lg:mb-5', className)}>
      <h2 className="t-h3 text-ink">{title}</h2>
      {action}
    </div>
  );
}
