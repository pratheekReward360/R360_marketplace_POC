import { Suspense } from 'react';
import { CategoryPage, CategorySkeleton } from '@/features/bills/category-page';

export const metadata = { title: 'Billers · Bill Pay' };

export default function Page({ params }: { params: Promise<{ category: string }> }) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryPage params={params} />
    </Suspense>
  );
}
