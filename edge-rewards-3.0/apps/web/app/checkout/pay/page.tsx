import { Suspense } from 'react';
import { CheckoutSkeleton } from '@/features/store/checkout-address';
import { CheckoutPay } from '@/features/store/checkout-pay';

export const metadata = { title: 'Review and pay' };

export default function Page() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutPay />
    </Suspense>
  );
}
