import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CategoryLevel } from '@/features/store/category-browser';
import { categoryName } from '@/lib/store-server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await categoryName((await params).id)) ?? 'Categories' };
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-[70dvh]" />}>
      <CategoryLevel params={params} />
    </Suspense>
  );
}
