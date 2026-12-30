import { Suspense } from 'react';
import { BrandsPage } from '@/features/store/brands-page';

export const metadata = { title: 'Brands' };

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-[70dvh]" />}>
      <BrandsPage />
    </Suspense>
  );
}
