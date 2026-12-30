import { Suspense } from 'react';
import { FlightResultsPage, ResultsSkeleton } from '@/features/flights/results/results-page';

export const metadata = { title: 'Flights' };

export default function Page() {
  return (
    <Suspense fallback={<ResultsSkeleton />}>
      <FlightResultsPage />
    </Suspense>
  );
}
