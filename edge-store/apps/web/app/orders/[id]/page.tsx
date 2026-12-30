import { Suspense } from 'react';
import { OrderPage, OrderSkeleton } from '@/features/store/order-page';

export const metadata = { title: 'Order details' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<OrderSkeleton />}>
      <OrderPage params={params} />
    </Suspense>
  );
}
