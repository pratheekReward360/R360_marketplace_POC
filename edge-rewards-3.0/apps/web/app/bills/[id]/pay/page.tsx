import { Suspense } from 'react';
import { PayBill, PaySkeleton } from '@/features/bills/pay-bill';

export const metadata = { title: 'Pay bill · Bill Pay' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <PayBill params={params} />
    </Suspense>
  );
}
