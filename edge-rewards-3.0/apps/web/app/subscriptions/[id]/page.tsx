import { Suspense } from 'react';
import { SubDetail, SubDetailSkeleton } from '@/features/subscriptions/sub-detail';

export const metadata = { title: 'Subscription' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<SubDetailSkeleton />}>
      <SubDetail params={params} />
    </Suspense>
  );
}
