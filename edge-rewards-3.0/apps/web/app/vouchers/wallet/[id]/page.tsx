import { Suspense } from 'react';
import { CodePage, CodeSkeleton } from '@/features/vouchers/code-page';

export const metadata = { title: 'Voucher code' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<CodeSkeleton />}>
      <CodePage params={params} />
    </Suspense>
  );
}
