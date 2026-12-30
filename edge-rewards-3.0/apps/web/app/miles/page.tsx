import { Suspense } from 'react';
import { MilesHub } from '@/features/miles/hub-page';
import { FlowSkeleton } from '@/features/miles/kit';

export const metadata = { title: 'Points/Miles Transfer' };

export default function Page() {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <MilesHub />
    </Suspense>
  );
}
