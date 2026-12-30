import { Suspense } from 'react';
import { ExperienceDetail, ExperienceSkeleton } from '@/features/experiences/detail-page';

export const metadata = { title: 'Experience' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ExperienceSkeleton />}>
      <ExperienceDetail params={params} />
    </Suspense>
  );
}
