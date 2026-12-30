import { Suspense } from 'react';
import { TripPage, TripSkeleton } from '@/features/trips/trip-page';

export const metadata = { title: 'Trip' };

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={<TripSkeleton />}>
      <TripPage params={params} />
    </Suspense>
  );
}
