import { Suspense } from 'react';
import { CheckoutAddress, CheckoutSkeleton } from '@/features/store/checkout-address';

export const metadata = { title: 'Delivery address' };

export default function Page() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutAddress />
    </Suspense>
  );
}
