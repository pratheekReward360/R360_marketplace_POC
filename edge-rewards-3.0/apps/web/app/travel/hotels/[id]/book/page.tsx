import { Suspense } from 'react';
import { BookSkeleton, HotelBook } from '@/features/hotels/book-page';

export const metadata = { title: 'Confirm your stay' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<BookSkeleton />}>
      <HotelBook params={params} />
    </Suspense>
  );
}
