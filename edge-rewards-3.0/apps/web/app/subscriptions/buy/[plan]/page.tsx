import { Suspense } from 'react';
import { BuyPlan, BuySkeleton } from '@/features/subscriptions/buy-plan';

export const metadata = { title: 'Buy a plan · Subscriptions' };

export default function Page({ params }: { params: Promise<{ plan: string }> }) {
  return (
    <Suspense fallback={<BuySkeleton />}>
      <BuyPlan params={params} />
    </Suspense>
  );
}
