import { Suspense } from 'react';
import { LinkPage } from '@/features/miles/link-page';
import { FlowSkeleton } from '@/features/miles/kit';

export const metadata = { title: 'Link membership' };

export default function Page({ params }: { params: Promise<{ partner: string }> }) {
  return (
    <Suspense fallback={<FlowSkeleton />}>
      <LinkPage params={params} />
    </Suspense>
  );
}
