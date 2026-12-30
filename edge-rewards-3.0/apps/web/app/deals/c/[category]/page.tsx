import { Suspense } from 'react';
import { CategoryPage, CategorySkeleton } from '@/features/deals/category-page';

export const metadata = { title: 'Grab Deals' };

export default function Page({ params }: { params: Promise<{ category: string }> }) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryPage params={params} />
    </Suspense>
  );
}
