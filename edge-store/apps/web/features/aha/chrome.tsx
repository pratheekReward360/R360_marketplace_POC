'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Eye, History, Settings, SquarePen, X } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import { cn } from '@/lib/cn';
import { AhaOrb, IconButton } from '@/components/ui';
import { AxisBlock, StoreWordmark } from '@/components/shell/brand';
import { PointsPill } from '@/components/shell/header';

export type AhaTab = 'chat' | 'history' | 'watch' | 'settings';

const TABS: { id: AhaTab; href: string; label: string; icon: typeof History }[] = [
  { id: 'history', href: '/aha/history', label: 'History', icon: History },
  { id: 'watch', href: '/aha/watch', label: 'Watching', icon: Eye },
  { id: 'settings', href: '/aha/settings', label: 'Settings', icon: Settings },
];

/** Leaves AHA! the way the customer came in (it opens as a full-screen layer). */
export function useCloseAha() {
  const router = useRouter();
  return () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/store', { transitionTypes: ['nav-down'] } as never);
  };
}

/**
 * Web bar for every AHA! screen (AHA! is a bare route: no site header). Keeps the Axis lockup so it still
 * reads as the Edge Store, aligns to the page container, and carries the AHA! sections + live points.
 */
export function AhaWebBar({ active, onNewChat }: { active: AhaTab; onNewChat?: () => void }) {
  const close = useCloseAha();
  return (
    <header className="sticky top-0 z-40 hidden shrink-0 bg-white lg:block" style={{ viewTransitionName: 'site-header' }}>
      <div className="h-1 bg-burgundy" />
      <div className="flex h-16 items-center border-b border-line">
        <Link href="/store" aria-label="EdgeStore" className="flex h-full items-center">
          <AxisBlock height={64} logoHeight={23} />
        </Link>
        <div className="flex min-w-0 flex-1 items-center gap-4 max-xl:gap-2.5 pr-[max(32px,calc((100vw-var(--page))/2))]">
          <Link href="/store" className="shrink-0 max-xl:hidden">
            <StoreWordmark height={17} />
          </Link>
          <span className="h-7 w-px shrink-0 bg-line max-xl:hidden" />
          <Link href="/aha" onClick={onNewChat ? (e) => (e.preventDefault(), onNewChat()) : undefined} className="flex min-w-0 shrink-0 items-center gap-2.5">
            <AhaOrb size={40} glow />
            <span className="leading-tight">
              <span className="block text-[18px] font-black italic text-ink">AHA!</span>
              <span className="block t-caption text-ink-3 max-xl:hidden">Your EDGE REWARDS agent</span>
            </span>
          </Link>
          <nav aria-label="AHA!" className="ml-auto flex items-center gap-1">
            {onNewChat ? (
              <button type="button" onClick={onNewChat} className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 max-xl:px-2.5 text-[14px] font-bold text-ink-2 transition hover:bg-ink/5 hover:text-ink">
                <SquarePen className="size-4" /> New chat
              </button>
            ) : (
              <Link href="/aha" transitionTypes={['nav-back']} className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 max-xl:px-2.5 text-[14px] font-bold text-ink-2 transition hover:bg-ink/5 hover:text-ink">
                <SquarePen className="size-4" /> New chat
              </Link>
            )}
            {TABS.map((t) => (
              <Link
                key={t.id}
                href={t.href}
                transitionTypes={['nav-forward']}
                aria-current={active === t.id ? 'page' : undefined}
                className={cn('inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 max-xl:px-2.5 text-[14px] font-bold transition', active === t.id ? 'bg-blush text-burgundy' : 'text-ink-2 hover:bg-ink/5 hover:text-ink')}
              >
                <t.icon className="size-4" /> {t.label}
              </Link>
            ))}
          </nav>
          <span className="h-7 w-px shrink-0 bg-line" />
          <PointsPill />
          <IconButton label="Close AHA!" variant="outline" className="size-10" onClick={close}>
            <X className="size-5" />
          </IconButton>
        </div>
      </div>
    </header>
  );
}

/**
 * Phone top bar for the chat: close, the AHA! orb + name (tap for History / Watching / Settings), live points.
 */
export function AhaPhoneBar({ onNewChat }: { onNewChat: () => void }) {
  const close = useCloseAha();
  const item = 'flex h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-[15px] font-semibold text-ink outline-none data-[highlighted]:bg-canvas';
  return (
    <header className="relative z-40 flex h-14 shrink-0 items-center gap-1 border-b border-line bg-white/95 px-2 backdrop-blur-md lg:hidden">
      <IconButton label="Close AHA!" onClick={close} className="size-10">
        <X className="size-[22px]" />
      </IconButton>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1 pr-0.5 text-left outline-none" aria-label="AHA! menu">
          <AhaOrb size={40} glow />
          <span className="min-w-0 leading-tight">
            <span className="flex items-center gap-1 text-[17px] font-black italic text-ink">
              AHA! <ChevronDown className="size-4 not-italic text-ink-3" strokeWidth={2.4} />
            </span>
            <span className="block truncate t-caption text-ink-3">Your EDGE REWARDS agent</span>
          </span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={6} className="z-[120] w-60 rounded-lg bg-white p-1.5 shadow-overlay ring-1 ring-line data-[state=open]:animate-[rise-in_180ms_var(--ease-edge)]">
            <DropdownMenu.Item className={item} onSelect={onNewChat}>
              <SquarePen className="size-[18px] text-burgundy" /> New chat
            </DropdownMenu.Item>
            {TABS.map((t) => (
              <DropdownMenu.Item key={t.id} asChild className={item}>
                <Link href={t.href} transitionTypes={['nav-forward']}>
                  <t.icon className="size-[18px] text-burgundy" /> {t.id === 'watch' ? 'AHA! is watching' : t.label}
                </Link>
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <div className="shrink-0">
        <PointsPill compact />
      </div>
    </header>
  );
}
