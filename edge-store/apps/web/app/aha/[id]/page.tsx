import { Suspense, ViewTransition } from 'react';
import { AhaConversationPage } from '@/features/aha/chat-page';
import { AhaChatShell } from '@/features/aha/entry';

export const metadata = { title: 'AHA!' };

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <ViewTransition enter={{ 'nav-up': 'nav-up', 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }} exit={{ 'nav-down': 'nav-down', 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }} default="none">
      <Suspense fallback={<AhaChatShell />}>
        <AhaConversationPage params={params} />
      </Suspense>
    </ViewTransition>
  );
}
