import { Suspense } from 'react';
import { PayPage, PaySkeleton } from '@/features/vouchers/pay-page';

export const metadata = { title: 'Review and pay' };

export default function Page({ params }: { params: Promise<{ brand: string }> }) {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <PayPage params={params} />
    </Suspense>
  );
}
