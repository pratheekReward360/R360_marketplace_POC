'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Bell, ChevronDown, LogOut, Search, ShoppingBag } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { notifications, store } from '@edge/api';
import { fmtNum, initials } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AnimatedNumber, Coin } from '@/components/ui';
import { StoreSearchBox } from '@/features/store/search-box';
import { AxisBlock, StoreWordmark } from './brand';

/** Web header (≥1024px): wordmark, search, controls. Neutral controls; only the points pill carries colour. */
export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState('');
  // Inside the store the search box looks through products only.
  const inStore = /^\/(store|cart|checkout)/.test(pathname);
  // Coming home to the store front starts a new search: the words from the last one go.
  const [seen, setSeen] = useState(pathname);
  const [visit, setVisit] = useState(0);
  if (seen !== pathname) {
    setSeen(pathname);
    if (pathname === '/store') setVisit(visit + 1);
  }

  return (
    <header className="sticky top-0 z-50 hidden bg-white lg:block" style={{ viewTransitionName: 'site-header' }}>
      <div className="h-1 bg-burgundy" />
      <div className="flex h-[68px] items-center border-b border-line">
        <Link href="/store" className="flex h-full items-center" aria-label="EdgeStore">
          <AxisBlock height={68} logoHeight={25} />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3 pr-[max(32px,calc((100vw-var(--page))/2))]">
          <Link href="/store" className="shrink-0">
            <StoreWordmark height={18} />
          </Link>
          {/* the bar fills the room between the wordmark and the controls; /search has its own box */}
          <div className="min-w-0 flex-1 px-5 max-xl:px-3">
            {inStore && <StoreSearchBox key={visit} size="sm" className="w-full" />}
            {!inStore && !pathname.startsWith('/search') && (
              <form
                role="search"
                className="w-full"
                onSubmit={(e) => {
                  e.preventDefault();
                  router.push(`/search?q=${encodeURIComponent(q)}`);
                }}
              >
                <label className="flex h-11 items-center gap-2.5 rounded-full bg-white px-4 ring-1 ring-inset ring-line-strong transition focus-within:ring-2 focus-within:ring-burgundy">
                  <Search className="size-[18px] shrink-0 text-ink-3" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products and brands" aria-label="Search" className="w-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-3" />
                </label>
              </form>
            )}
          </div>
          <PointsPill />
          <CartButton />
          <BellButton />
          <AvatarMenu />
        </div>
      </div>
    </header>
  );
}

/** The full pill keeps its width while the balance loads, so the search bar beside it does not move. */
export function PointsPill({ compact }: { compact?: boolean }) {
  const { data } = useWallet();
  return (
    <Link href="/points" aria-label={data ? `${fmtNum(data.points)} pts, your EDGE REWARD Points` : 'EDGE REWARD Points'} className={cn('relative max-lg:tap flex h-10 shrink-0 items-center gap-2 rounded-full bg-blush pl-1.5 pr-3.5 ring-1 ring-inset ring-blush-strong transition hover:bg-blush-strong', compact ? 'h-9 pr-3' : 'min-w-[128px]')}>
      <Coin size={compact ? 24 : 28} />
      <span className="flex items-baseline gap-1 whitespace-nowrap leading-none">
        <span className="text-[15px] font-bold text-burgundy">{data ? <AnimatedNumber value={data.points} /> : '—'}</span>
        {!compact && <span className="text-[13px] font-semibold text-burgundy/75">pts</span>}
      </span>
    </Link>
  );
}

export function CartButton({ className }: { className?: string }) {
  const { data } = useApi(store.getCart, undefined, { retry: false });
  const n = data?.count ?? 0;
  return (
    <Link href="/cart" aria-label={`Cart, ${n} items`} className={cn('relative max-lg:min-[380px]:tap grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong', className)}>
      <ShoppingBag className="size-[19px]" />
      {n > 0 && (
        <motion.span key={n} initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-pink px-1 text-[12px] font-bold text-white ring-2 ring-white">
          {n}
        </motion.span>
      )}
    </Link>
  );
}

export function BellButton({ className }: { className?: string }) {
  const { data } = useApi(notifications.listNotifications);
  const unread = data?.unread ?? 0;
  return (
    <Link href="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className={cn('relative max-lg:min-[380px]:tap grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong', className)}>
      <Bell className="size-[19px]" />
      {unread > 0 && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-pink ring-2 ring-white" />}
    </Link>
  );
}

function AvatarMenu() {
  const name = 'Aarav Kapoor';
  const item = 'flex h-10 cursor-pointer items-center rounded-md px-3 text-[14px] font-semibold text-ink outline-none data-[highlighted]:bg-canvas';
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="flex shrink-0 items-center gap-1 rounded-full" aria-label="Account menu">
        <span className="grid size-10 place-items-center rounded-full bg-lavender text-[14px] font-bold text-burgundy ring-1 ring-inset ring-lavender-strong">{initials(name)}</span>
        <ChevronDown className="size-4 text-ink-3 max-xl:hidden" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={10} className="z-[120] w-60 rounded-lg bg-white p-1.5 shadow-overlay ring-1 ring-line data-[state=open]:animate-[rise-in_180ms_var(--ease-edge)]">
          <div className="px-3 pb-2 pt-2">
            <p className="text-[15px] font-bold text-ink">{name}</p>
            <p className="t-caption text-ink-3">Burgundy · since 2019</p>
          </div>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          {[
            ['/account', 'My account'],
            ['/orders', 'My orders'],
            ['/points/history', 'Points history'],
            ['/aha/watch', 'AHA! is watching'],
            ['/help', 'Help centre'],
          ].map(([href, label]) => (
            <DropdownMenu.Item key={href} asChild className={item}>
              <Link href={href!}>{label}</Link>
            </DropdownMenu.Item>
          ))}
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item asChild className={cn(item, 'text-ink-2')}>
            <Link href="/login">
              <LogOut className="mr-2 size-4" /> Sign out
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
