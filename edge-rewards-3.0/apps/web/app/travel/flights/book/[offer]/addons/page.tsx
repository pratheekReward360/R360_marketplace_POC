import { Suspense } from 'react';
import { AddonsPage } from '@/features/flights/booking/addons-page';
import { BookingSkeleton } from '@/features/flights/booking/shell';

export const metadata = { title: 'Add-ons' };

export default function Page({ params }: { params: Promise<{ offer: string }> }) {
  return (
    <Suspense fallback={<BookingSkeleton step={3} />}>
      <AddonsPage params={params} />
    </Suspense>
  );
}
