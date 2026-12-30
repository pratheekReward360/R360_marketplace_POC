import { Suspense } from 'react';
import { VerifyPage } from '@/features/miles/verify-page';
import { FlowSkeleton } from '@/features/miles/kit';

export const metadata = { title: 'Confirm transfer' };

export default function Page({ params }: { params: Promise<{ partner: string }> }) {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <VerifyPage params={params} />
    </Suspense>
  );
}
