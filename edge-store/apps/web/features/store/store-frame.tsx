import { cacheLife } from 'next/cache';
import { Suspense, type ReactNode } from 'react';
import { catalogue } from '@edge/mocks/catalogue';
import { CompareTray } from './compare';
import { SampleNote, StoreNav, StoreNavFallback } from './store-nav';

/** The largest departments with products in them, for the bar. Read from the category data, so a new one appears by itself. */
export async function departmentLinks() {
  'use cache';
  cacheLife('hours');
  return catalogue()
    .menu()
    .departments.filter((d) => d.count)
    .map(({ id, name, href }) => ({ id, name, href }));
}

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
