'use client';

import Link from 'next/link';
import { Search } from 'lucide-react';
import { AxisBlock, StoreWordmark } from './brand';
import { BellButton, PointsPill } from './header';

/** Phone top bar on Points: Axis block, wordmark, points, search, notifications. */
export function MobileTopBar() {
  return (
    <div className="sticky top-0 z-50 flex h-14 items-center bg-white shadow-[0_1px_0_var(--color-line)] lg:hidden" style={{ viewTransitionName: 'site-header' }}>
      <Link href="/store" aria-label="EdgeStore" className="flex h-full items-center max-[339px]:w-[111px]">
        <AxisBlock height={56} logoHeight={19} />
      </Link>
      <StoreWordmark height={13} className="ml-0.5 min-w-0 max-[499px]:hidden" />
      <div className="ml-auto flex items-center gap-1.5 pr-3 max-[379px]:gap-0 max-[379px]:pr-1 max-[339px]:[&>a:not(:first-child)]:size-9">
        <PointsPill compact />
        <Link href="/search" aria-label="Search" className="relative max-lg:min-[380px]:tap grid size-10 place-items-center rounded-full text-ink-2 hover:bg-ink/5">
          <Search className="size-[21px]" />
        </Link>
        <BellButton className="ring-0" />
      </div>
    </div>
  );
}
