import { Suspense } from 'react';
import { HotelRooms, RoomsPageSkeleton } from '@/features/hotels/rooms-page';

export const metadata = { title: 'Choose your room' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<RoomsPageSkeleton />}>
      <HotelRooms params={params} />
    </Suspense>
  );
}
