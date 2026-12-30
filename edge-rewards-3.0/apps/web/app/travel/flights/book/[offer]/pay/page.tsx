import { Suspense } from 'react';
import { PayPage } from '@/features/flights/booking/pay-page';
import { BookingSkeleton } from '@/features/flights/booking/shell';

export const metadata = { title: 'Review and pay' };

export default function Page({ params }: { params: Promise<{ offer: string }> }) {
  return (
    <Suspense fallback={<BookingSkeleton step={4} />}>
      <PayPage params={params} />
    </Suspense>
  );
}
