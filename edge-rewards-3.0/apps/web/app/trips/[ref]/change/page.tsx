import { Suspense } from 'react';
import { ChangePage } from '@/features/trips/change-page';
import { TripSkeleton } from '@/features/trips/trip-page';

export const metadata = { title: 'Change date' };

export default function Page({ params }: { params: Promise<{ ref: string }> }) {
  return (
    <Suspense fallback={<TripSkeleton />}>
      <ChangePage params={params} />
    </Suspense>
  );
}
