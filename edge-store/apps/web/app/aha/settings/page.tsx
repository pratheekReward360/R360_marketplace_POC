import { ViewTransition } from 'react';
import { AhaSettingsPage } from '@/features/aha/settings-page';

export const metadata = { title: 'AHA! settings' };

export default function Page() {
  return (
    <ViewTransition enter={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', 'nav-up': 'nav-up', default: 'none' }} exit={{ 'nav-forward': 'nav-forward', 'nav-back': 'nav-back', default: 'none' }} default="none">
      <AhaSettingsPage />
    </ViewTransition>
  );
}
