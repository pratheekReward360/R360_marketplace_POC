import { Suspense } from 'react';
import { GiftPage, GiftSkeleton } from '@/features/vouchers/gift-page';

export const metadata = { title: 'Gift details' };

export default function Page({ params }: { params: Promise<{ brand: string }> }) {
  return (
    <Suspense fallback={<GiftSkeleton />}>
      <GiftPage params={params} />
    </Suspense>
  );
}
