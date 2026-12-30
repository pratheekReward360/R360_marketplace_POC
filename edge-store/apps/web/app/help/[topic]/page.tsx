import { Suspense } from 'react';
import { TopicPage } from '@/features/help/topic-page';

export const metadata = { title: 'Help' };

export default function Page({ params }: { params: Promise<{ topic: string }> }) {
  return (
    <Suspense fallback={<div className="min-h-dvh" />}>
      <TopicPage params={params} />
    </Suspense>
  );
}
