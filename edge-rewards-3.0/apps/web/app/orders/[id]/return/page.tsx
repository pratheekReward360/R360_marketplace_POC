import { Suspense } from 'react';
import { ReturnPage, ReturnSkeleton } from '@/features/store/return-page';

export const metadata = { title: 'Cancel or return' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ReturnSkeleton />}>
      <ReturnPage params={params} />
    </Suspense>
  );
}
