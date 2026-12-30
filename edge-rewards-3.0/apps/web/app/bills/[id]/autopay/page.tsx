import { Suspense } from 'react';
import { AutopayPage, AutopaySkeleton } from '@/features/bills/autopay';

export const metadata = { title: 'Autopay · Bill Pay' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AutopaySkeleton />}>
      <AutopayPage params={params} />
    </Suspense>
  );
}
