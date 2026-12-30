import { Suspense } from 'react';
import { GoPage, GoSkeleton } from '@/features/deals/go-page';

export const metadata = { title: 'Taking you to the partner' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<GoSkeleton withHeader />}>
      <GoPage params={params} />
    </Suspense>
  );
}
