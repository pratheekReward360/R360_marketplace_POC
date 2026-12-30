'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Bell, ChevronDown, LogOut, Search, ShoppingBag } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { useState } from 'react';
import { notifications, store } from '@edge/api';
import { initials } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaOrb, AnimatedNumber, Coin } from '@/components/ui';
import { AxisBlock, EdgeWordmark, VersionChip } from './brand';

export const NAV = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/travel', label: 'Travel EDGE', match: (p: string) => p.startsWith('/travel') || p.startsWith('/trips') },
  { href: '/store', label: 'Store', match: (p: string) => p.startsWith('/store') || p.startsWith('/cart') || p.startsWith('/checkout') },
  { href: '/vouchers', label: 'Vouchers', match: (p: string) => p.startsWith('/vouchers') },
  { href: '/deals', label: 'Grab Deals', match: (p: string) => p.startsWith('/deals') },
  { href: '/miles', label: 'Points/Miles Transfer', match: (p: string) => p.startsWith('/miles') },
  { href: '/bills', label: 'Bill Pay', match: (p: string) => p.startsWith('/bills'), isNew: true },
  { href: '/subscriptions', label: 'Subscriptions', match: (p: string) => p.startsWith('/subscriptions'), isNew: true },
];

/** Web header (≥1024px). Neutral controls; only the points pill and Ask AHA! carry colour. */
export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const [q, setQ] = useState('');

  return (
    <header className="sticky top-0 z-50 hidden bg-white lg:block" style={{ viewTransitionName: 'site-header' }}>
      <div className="h-1 bg-burgundy" />
      <div className="flex h-[68px] items-center border-b border-line">
        <Link href="/" className="flex h-full items-center" aria-label="EDGE REWARDS home">
          <AxisBlock height={68} logoHeight={25} />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-3 pr-[max(16px,calc((100vw-1240px)/2))]">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <EdgeWordmark height={21} />
            <VersionChip />
          </Link>
          {!pathname.startsWith('/search') && (
          <form
            role="search"
            className="ml-auto w-full max-w-[360px] max-xl:max-w-[240px]"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(`/search?q=${encodeURIComponent(q)}`);
            }}
          >
            <label className="flex h-10 items-center gap-2 rounded-full bg-white px-4 ring-1 ring-inset ring-line transition focus-within:ring-2 focus-within:ring-burgundy">
              <Search className="size-[18px] text-ink-3" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search flights, hotels, products or brands" aria-label="Search" className="w-full bg-transparent text-[14px] outline-none placeholder:text-ink-3" />
            </label>
          </form>
          )}
          <PointsPill />
          <CartButton />
          <BellButton />
          <Link href="/aha" transitionTypes={['nav-up']} className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-cta pl-1 pr-4 text-[15px] font-bold text-white shadow-cta transition hover:bg-burgundy active:scale-[.97]">
            <AhaOrb size={32} />
            Ask AHA!
          </Link>
          <AvatarMenu />
        </div>
      </div>
      <nav aria-label="Main" className="border-b border-line">
        <div className="container-edge flex h-12 items-center gap-7 max-xl:gap-5">
          {NAV.map((n) => {
            const on = n.match(pathname);
            return (
              <Link key={n.href} href={n.href} className={cn('relative flex h-full shrink-0 items-center gap-1.5 text-[15px] transition-colors', on ? 'font-bold text-burgundy' : 'text-ink-2 hover:text-ink')}>
                {n.label}
                {n.isNew && <span className="rounded-full bg-lavender px-1.5 py-[3px] text-[12px] font-bold leading-none text-burgundy">New</span>}
                {on && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-burgundy" />}
              </Link>
            );
          })}
          <div className="ml-auto flex items-center gap-5 text-[14px] text-ink-2 max-xl:hidden">
            <Link href="/trips" className="hover:text-ink">
              My trips
            </Link>
            <Link href="/help" className="hover:text-ink">
              Help
            </Link>
          </div>
        </div>
      </nav>
    </header>
  );
}

export function PointsPill({ compact }: { compact?: boolean }) {
  const { data } = useWallet();
  return (
    <Link href="/points" aria-label={`${data?.points ?? ''} EDGE REWARD Points`} className={cn('tap-target flex h-10 shrink-0 items-center gap-2 rounded-full bg-blush pl-1.5 pr-3.5 ring-1 ring-inset ring-blush-strong transition hover:bg-blush-strong', compact && 'h-9 pr-3')}>
      <Coin size={compact ? 24 : 28} />
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-bold text-burgundy">{data ? <AnimatedNumber value={data.points} /> : '—'}</span>
        {!compact && <span className="mt-0.5 text-[12px] font-semibold leading-none text-burgundy/75">pts</span>}
      </span>
    </Link>
  );
}

function CartButton() {
  const { data } = useApi(store.getCart, undefined, { retry: false });
  const n = data?.count ?? 0;
  return (
    <Link href="/cart" aria-label={`Cart, ${n} items`} className="tap-target relative grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong">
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
    <Link href="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className={cn('tap-target relative grid size-10 shrink-0 place-items-center rounded-full bg-white text-ink-2 ring-1 ring-inset ring-line transition hover:ring-line-strong', className)}>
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
      <DropdownMenu.Trigger className="flex shrink-0 items-center gap-1 rounded-full outline-none" aria-label="Account menu">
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
            ['/trips', 'My trips'],
            ['/vouchers/wallet', 'My vouchers'],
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
