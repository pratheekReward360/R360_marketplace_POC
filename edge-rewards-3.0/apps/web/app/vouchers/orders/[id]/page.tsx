import { Suspense } from 'react';
import { OrderPage, OrderSkeleton } from '@/features/vouchers/order-page';

export const metadata = { title: 'Your e-voucher' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderPage params={params} />
    </Suspense>
  );
}
