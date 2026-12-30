import { Suspense } from 'react';
import { OtpPage } from '@/features/auth/otp-page';

export const metadata = { title: 'Verify OTP' };

export default function Page() {
  return (
    <Suspense>
      <OtpPage />
    </Suspense>
  );
}
