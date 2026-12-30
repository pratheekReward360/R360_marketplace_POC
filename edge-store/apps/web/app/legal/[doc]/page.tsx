import { Suspense } from 'react';
import { LegalPage } from '@/features/legal/legal-page';

export const metadata = { title: 'Legal' };

export default function Page({ params }: { params: Promise<{ doc: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <LegalPage params={params} />
    </Suspense>
  );
}
