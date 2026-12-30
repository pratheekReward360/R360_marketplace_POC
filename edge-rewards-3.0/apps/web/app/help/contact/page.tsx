import { Suspense } from 'react';
import { ContactPage } from '@/features/help/contact-page';

export const metadata = { title: 'Raise a request' };

export default function Page() {
  return (
    <Suspense>
      <ContactPage />
    </Suspense>
  );
}
