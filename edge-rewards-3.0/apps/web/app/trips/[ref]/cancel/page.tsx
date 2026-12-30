import { Suspense } from 'react';
import { CancelPage } from '@/features/trips/cancel-page';
import { TripSkeleton } from '@/features/trips/trip-page';

export const metadata = { title: 'Cancel booking' };

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={<TripSkeleton />}>
      <CancelPage params={params} />
    </Suspense>
  );
}
