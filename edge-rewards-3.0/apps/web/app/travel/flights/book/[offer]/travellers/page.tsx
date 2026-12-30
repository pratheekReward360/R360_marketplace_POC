import { Suspense } from 'react';
import { TravellersPage } from '@/features/flights/booking/travellers-page';
import { BookingSkeleton } from '@/features/flights/booking/shell';

export const metadata = { title: 'Who’s flying' };

export default function Page({ params }: { params: Promise<{ offer: string }> }) {
  return (
    <Suspense fallback={<BookingSkeleton step={1} />}>
      <TravellersPage params={params} />
    </Suspense>
  );
}
