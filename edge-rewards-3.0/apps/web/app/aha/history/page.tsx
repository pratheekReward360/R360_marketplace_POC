import { ViewTransition } from 'react';
import { AhaHistoryPage } from '@/features/aha/history-page';

export const metadata = { title: 'AHA! history' };

export default function Page() {
  return (
    <ViewTransition enter={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', 'nav-up': 'nav-up', default: 'none' }} exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }} default="none">
      <AhaHistoryPage />
    </ViewTransition>
  );
}
