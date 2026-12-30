import { Suspense } from 'react';
import { TransferPage } from '@/features/miles/transfer-page';
import { FlowSkeleton } from '@/features/miles/kit';

export const metadata = { title: 'Transfer status' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <TransferPage params={params} />
    </Suspense>
  );
}
