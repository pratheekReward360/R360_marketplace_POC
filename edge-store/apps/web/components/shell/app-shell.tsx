'use client';

import { usePathname } from 'next/navigation';
import { useOffline } from 'next/offline';
import { WifiOff } from 'lucide-react';
import { Suspense, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { TAB_ROOTS, TOP_BAR_ROOTS } from '@/lib/nav';
import { Footer } from './footer';
import { Header } from './header';
import { InstallSheet } from './install-sheet';
import { MobileTopBar } from './mobile-top-bar';
import { TabBar } from './tab-bar';

/** Phone tabs show on the main sections only; flows and detail pages bring their own bottom bars. */
const BARE = ['/login', '/aha', '/gate'];

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh">{children}</div>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const bare = BARE.some((b) => pathname === b || pathname.startsWith(b + '/'));
  const tabs = TAB_ROOTS.includes(pathname);
  const topBar = TOP_BAR_ROOTS.includes(pathname);
  const offline = useOffline();

  if (bare) return <>{children}</>;
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-4 focus-visible:top-4 focus-visible:z-[210] focus-visible:rounded-md focus-visible:bg-white focus-visible:px-5 focus-visible:py-3 focus-visible:text-[15px] focus-visible:font-bold focus-visible:text-burgundy focus-visible:shadow-overlay">
        Skip to content
      </a>
      <Header />
      {topBar && <MobileTopBar />}
      {offline && (
        <div role="status" className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-ink px-4 py-2 text-[13px] font-semibold text-white lg:top-[72px]">
          <WifiOff className="size-4" /> You’re offline. We’ll reconnect and pick up where you left off.
        </div>
      )}
      <main id="main" tabIndex={-1} className={cn('flex-1 outline-none', tabs && 'pb-tabbar')}>
        {children}
        {/* Web says this in the footer, and store pages say it themselves. */}
        {tabs && pathname !== '/store' && <p className="container-edge pb-6 text-center t-caption text-ink-3 lg:hidden">Demo. Prices, stock and offers are samples.</p>}
      </main>
      <Footer />
      {tabs && <TabBar />}
      <InstallSheet />
    </div>
  );
}
