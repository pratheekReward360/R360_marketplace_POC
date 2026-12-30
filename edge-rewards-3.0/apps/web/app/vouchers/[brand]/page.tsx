import { Suspense } from 'react';
import { BrandPage, BrandSkeleton } from '@/features/vouchers/brand-page';

export const metadata = { title: 'E-voucher' };

export default function Page({ params }: { params: Promise<{ brand: string }> }) {
  return (
    <Suspense fallback={<BrandSkeleton />}>
      <BrandPage params={params} />
    </Suspense>
  );
}
