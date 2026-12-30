import { Suspense } from 'react';
import { AmountPage } from '@/features/miles/amount-page';
import { FlowSkeleton } from '@/features/miles/kit';

export const metadata = { title: 'Transfer miles' };

export default function Page({ params }: { params: Promise<{ partner: string }> }) {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <AmountPage params={params} />
    </Suspense>
  );
}
