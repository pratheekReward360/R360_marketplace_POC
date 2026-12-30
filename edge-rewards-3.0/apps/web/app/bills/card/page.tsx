import { Suspense } from 'react';
import { CardBillPage } from '@/features/bills/card-bill';
import { PaySkeleton } from '@/features/bills/pay-bill';

export const metadata = { title: 'Pay card bill with points' };

export default function Page() {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <CardBillPage />
    </Suspense>
  );
}
