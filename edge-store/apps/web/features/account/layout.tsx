'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentProps, ReactNode } from 'react';
import { CreditCard, LayoutGrid, MapPin, SlidersHorizontal, UserRound } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PageHeader } from '@/components/ui';

export const ACCOUNT_NAV = [
  { href: '/account/profile', label: 'Profile', sub: 'Name, mobile, email', icon: UserRound },
  { href: '/account/addresses', label: 'Addresses', sub: 'Where we deliver', icon: MapPin },
  { href: '/account/cards', label: 'Cards', sub: 'Axis cards that earn', icon: CreditCard },
  { href: '/account/preferences', label: 'Preferences', sub: 'Alerts, language, motion', icon: SlidersHorizontal },
];

/**
 * Account sub-pages: one page header, and on web a sticky side nav so the section reads as one place.
 */
export function AccountLayout({ lead, accent, sub, actions, phoneTitle, phoneActions, children }: { lead: string; accent: string; sub?: ReactNode; actions?: ReactNode; phoneTitle?: string; phoneActions?: ComponentProps<typeof PageHeader>['phoneActions']; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <>
      <PageHeader back={{ href: '/account', label: 'Account' }} lead={lead} accent={accent} sub={sub} actions={actions} phoneTitle={phoneTitle} phoneActions={phoneActions} />
      <div className="container-edge pb-tabbar lg:pb-12">
        <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
          <nav aria-label="Account" className="hidden lg:block">
            <div className="sticky top-[96px] flex flex-col gap-0.5">
              <Link href="/account" className="mb-2 flex h-10 items-center gap-3 rounded-md px-3 t-body font-semibold text-ink-2 hover:bg-ink/5">
                <LayoutGrid className="size-[18px]" /> Account overview
              </Link>
              {ACCOUNT_NAV.map((n) => {
                const on = pathname === n.href;
                return (
                  <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined} className={cn('relative flex h-11 items-center gap-3 rounded-md px-3 t-body transition-colors', on ? 'bg-white font-bold text-burgundy shadow-card ring-1 ring-line' : 'font-semibold text-ink-2 hover:bg-ink/5')}>
                    {on && <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-full bg-burgundy" />}
                    <n.icon className="size-[18px]" />
                    {n.label}
                  </Link>
                );
              })}
            </div>
          </nav>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </>
  );
}
