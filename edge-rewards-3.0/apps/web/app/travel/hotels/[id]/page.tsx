import { Suspense } from 'react';
import { DetailSkeleton, HotelDetail } from '@/features/hotels/detail-page';

export const metadata = { title: 'Hotel' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <HotelDetail params={params} />
    </Suspense>
  );
}
