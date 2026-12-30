import { Suspense } from 'react';
import { HistoryPage } from '@/features/points/history-page';

export const metadata = { title: 'Points history' };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <HistoryPage />
    </Suspense>
  );
}
