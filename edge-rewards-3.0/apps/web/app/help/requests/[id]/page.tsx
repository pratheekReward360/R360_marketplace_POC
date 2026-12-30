import { Suspense } from 'react';
import { RequestPage } from '@/features/help/request-page';

export const metadata = { title: 'Service request' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <RequestPage params={params} />
    </Suspense>
  );
}
