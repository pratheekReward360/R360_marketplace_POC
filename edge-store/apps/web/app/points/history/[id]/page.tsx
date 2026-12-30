import { Suspense } from 'react';
import { TxnPage } from '@/features/points/txn-page';

export const metadata = { title: 'Points entry' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <TxnPage params={params} />
    </Suspense>
  );
}
