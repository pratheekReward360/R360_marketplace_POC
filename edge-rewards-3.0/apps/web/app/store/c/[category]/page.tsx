import { Suspense } from 'react';
import { ListingSkeleton, StoreListing } from '@/features/store/listing';

export const metadata = { title: 'Reward Store' };

export default function Page({ params }: { params: Promise<{ category: string }> }) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <StoreListing params={params} />
    </Suspense>
  );
}
