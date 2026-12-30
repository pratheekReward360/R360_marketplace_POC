import { Suspense } from 'react';
import { FarePage } from '@/features/flights/booking/fare-page';
import { BookingSkeleton } from '@/features/flights/booking/shell';

export const metadata = { title: 'Choose your fare' };

export default function Page({ params }: { params: Promise<{ offer: string }> }) {
  return (
    <Suspense fallback={<BookingSkeleton step={0} />}>
      <FarePage params={params} />
    </Suspense>
  );
}
