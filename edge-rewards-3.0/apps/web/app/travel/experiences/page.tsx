import { Suspense } from 'react';
import { ExperiencesList, ListSkeleton } from '@/features/experiences/list-page';

export const metadata = { title: 'Experiences' };

export default function Page() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ExperiencesList />
    </Suspense>
  );
}
