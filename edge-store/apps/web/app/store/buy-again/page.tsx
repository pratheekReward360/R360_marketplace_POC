import { Suspense } from 'react';
import { BuyAgainPage } from '@/features/store/buy-again-page';

export const metadata = { title: 'Buy again' };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[70dvh]" />}>
      <BuyAgainPage />
    </Suspense>
  );
}
