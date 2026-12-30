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
      <Header />
      {topBar && <MobileTopBar />}
      {offline && (
        <div role="status" className="sticky top-0 z-[60] flex items-center justify-center gap-2 bg-ink px-4 py-2 text-[13px] font-semibold text-white lg:top-[121px]">
          <WifiOff className="size-4" /> You’re offline. We’ll reconnect and pick up where you left off.
        </div>
      )}
      <main id="main" className={cn('flex-1', tabs && 'pb-tabbar')}>
        {children}
      </main>
      <Footer />
      {tabs && <TabBar />}
      <InstallSheet />
    </div>
  );
}
