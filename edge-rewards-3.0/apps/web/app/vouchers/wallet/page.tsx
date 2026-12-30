import { Suspense } from 'react';
import { WalletPage, WalletSkeleton } from '@/features/vouchers/wallet-page';

export const metadata = { title: 'My vouchers' };

export default function Page() {
  return (
    <Suspense fallback={<WalletSkeleton />}>
      <WalletPage />
    </Suspense>
  );
}
