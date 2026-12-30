import type { ReactNode } from 'react';
import { StoreFrame } from '@/features/store/store-frame';

export default function Layout({ children }: { children: ReactNode }) {
  return <StoreFrame>{children}</StoreFrame>;
}
