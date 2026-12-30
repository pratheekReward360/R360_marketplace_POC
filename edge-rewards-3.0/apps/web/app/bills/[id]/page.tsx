import { Suspense } from 'react';
import { BillDetail, DetailSkeleton } from '@/features/bills/bill-detail';

export const metadata = { title: 'Bill · Bill Pay' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <BillDetail params={params} />
    </Suspense>
  );
}
