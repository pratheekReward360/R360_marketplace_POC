import { Suspense } from 'react';
import { VouchersHome, VouchersHomeSkeleton } from '@/features/vouchers/vouchers-home';

export const metadata = { title: 'Gift cards & vouchers' };

export default function Page() {
  return (
    <Suspense fallback={<VouchersHomeSkeleton />}>
      <VouchersHome />
    </Suspense>
  );
}
