import { Suspense } from 'react';
import { AddBiller, AddBillerSkeleton } from '@/features/bills/add-biller';

export const metadata = { title: 'Add biller · Bill Pay' };

export default function Page({ params }: { params: Promise<{ biller: string }> }) {
  return (
    <Suspense fallback={<AddBillerSkeleton />}>
      <AddBiller params={params} />
    </Suspense>
  );
}
