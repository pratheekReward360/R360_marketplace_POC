import { Suspense } from 'react';
import { HotelResults, ResultsSkeleton } from '@/features/hotels/results-page';

export const metadata = { title: 'Hotels' };

export default function Page() {
  return (
    <Suspense fallback={<ResultsSkeleton />}>
      <HotelResults />
    </Suspense>
  );
}
