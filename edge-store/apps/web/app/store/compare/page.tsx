import { Suspense } from 'react';
import { ComparePage } from '@/features/store/compare';

export const metadata = { title: 'Compare' };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[70dvh]" />}>
      <ComparePage />
    </Suspense>
  );
}
