'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';
import { AxisBlock, EdgeWordmark } from './brand';
import { BellButton, PointsPill } from './header';

/** Phone top bar on the main tabs: Axis block, wordmark, points, search, notifications. */
export function MobileTopBar() {
  return (
    <div className="sticky top-0 z-50 flex h-14 items-center bg-white shadow-[0_1px_0_var(--color-line)] lg:hidden" style={{ viewTransitionName: 'site-header' }}>
      <Link href="/" aria-label="EDGE REWARDS home" className="flex h-full items-center">
        <AxisBlock height={56} logoHeight={19} />
      </Link>
      <EdgeWordmark height={15} className="ml-0.5 min-w-0 max-[479px]:hidden" />
      <div className="ml-auto flex items-center gap-1.5 pr-3 max-xs:gap-0.5 max-xs:pr-1">
        <PointsPill compact />
        <Link href="/search" aria-label="Search" className="tap-target grid size-10 place-items-center rounded-full text-ink-2 hover:bg-ink/5">
          <Search className="size-[21px]" />
        </Link>
        <BellButton className="ring-0" />
      </div>
    </div>
  );
}
