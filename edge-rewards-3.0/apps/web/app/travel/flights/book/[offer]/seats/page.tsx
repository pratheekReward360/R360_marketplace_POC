import { Suspense } from 'react';
import { SeatsPage } from '@/features/flights/booking/seats-page';
import { BookingSkeleton } from '@/features/flights/booking/shell';

export const metadata = { title: 'Pick your seats' };

export default function Page({ params }: { params: Promise<{ offer: string }> }) {
  return (
    <Suspense fallback={<BookingSkeleton step={2} />}>
      <SeatsPage params={params} />
    </Suspense>
  );
}
