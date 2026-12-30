import { Suspense } from 'react';
import { DealPage, DealSkeleton } from '@/features/deals/deal-page';

export const metadata = { title: 'Grab Deals' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DealSkeleton />}>
      <DealPage params={params} />
    </Suspense>
  );
}
