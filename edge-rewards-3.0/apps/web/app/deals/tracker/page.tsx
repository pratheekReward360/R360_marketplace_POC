import { Suspense } from 'react';
import { TrackerPage } from '@/features/deals/tracker-page';

export const metadata = { title: 'Deal tracker' };

export default function Page() {
  return (
    <Suspense>
      <TrackerPage />
    </Suspense>
  );
}
