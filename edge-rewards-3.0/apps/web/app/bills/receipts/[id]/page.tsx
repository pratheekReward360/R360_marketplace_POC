import { Suspense } from 'react';
import { ReceiptPage } from '@/features/bills/receipt';
import { PaySkeleton } from '@/features/bills/pay-bill';

export const metadata = { title: 'Receipt · Bill Pay' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PaySkeleton />}>
      <ReceiptPage params={params} />
    </Suspense>
  );
}
