import { Suspense, ViewTransition } from 'react';
import { AhaChatEntry, AhaChatShell } from '@/features/aha/entry';

export const metadata = { title: 'AHA!' };

export default function Page() {
  return (
    <ViewTransition enter={{ 'nav-up': 'nav-up', 'nav-back': 'nav-back', default: 'none' }} exit={{ 'nav-down': 'nav-down', 'nav-forward': 'nav-forward', default: 'none' }} default="none">
      <Suspense fallback={<AhaChatShell />}>
        <AhaChatEntry />
      </Suspense>
    </ViewTransition>
  );
}
