import { Suspense } from 'react';
import { OrdersPage } from '@/features/orders/orders-page';

export const metadata = { title: 'My orders' };

export default function Page() {
  return (
    <Suspense>
      <OrdersPage />
    </Suspense>
  );
}
