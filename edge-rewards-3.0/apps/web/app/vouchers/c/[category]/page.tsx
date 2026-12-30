import { Suspense } from 'react';
import { CategoryPage, CategorySkeleton } from '@/features/vouchers/category-page';

export const metadata = { title: 'Gift cards by category' };

export default function Page({ params }: { params: Promise<{ category: string }> }) {
  return (
    <Suspense fallback={<CategorySkeleton />}>
      <CategoryPage params={params} />
    </Suspense>
  );
}
