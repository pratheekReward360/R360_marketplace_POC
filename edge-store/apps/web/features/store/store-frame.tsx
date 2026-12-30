import { Suspense, type ReactNode } from 'react';
import { departmentLinks } from '@/lib/store-server';
import { CompareTray } from './compare';
import { SampleNote, StoreNav, StoreNavFallback } from './store-nav';

/** What every store page shares: the category bar, the compare tray and a line saying what is sample data. */
export async function StoreFrame({ children }: { children: ReactNode }) {
  const links = await departmentLinks();
  return (
    <>
      <Suspense fallback={<StoreNavFallback />}>
        <StoreNav links={links} />
      </Suspense>
      {children}
      <Suspense>
        <SampleNote />
      </Suspense>
      <Suspense>
        <CompareTray />
      </Suspense>
    </>
  );
}
