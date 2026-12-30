import { Suspense } from 'react';
import { BookSkeleton, ExperienceBook } from '@/features/experiences/book-page';

export const metadata = { title: 'Confirm your booking' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<BookSkeleton />}>
      <ExperienceBook params={params} />
    </Suspense>
  );
}
