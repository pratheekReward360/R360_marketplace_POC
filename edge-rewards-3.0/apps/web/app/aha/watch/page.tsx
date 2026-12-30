import { ViewTransition } from 'react';
import { AhaWatchPage } from '@/features/aha/watch-page';

export const metadata = { title: 'AHA! is watching' };

export default function Page() {
  return (
    <ViewTransition enter={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', 'nav-up': 'nav-up', default: 'none' }} exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }} default="none">
      <AhaWatchPage />
    </ViewTransition>
  );
}
