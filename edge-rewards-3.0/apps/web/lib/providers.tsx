'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { useState, type ReactNode } from 'react';
import { httpTransport, isApiError, setTransport } from '@edge/api';
import { installMocks } from '@edge/mocks';
import { Toaster } from '@/components/ui/toast';

/**
 * API mode:
 *   NEXT_PUBLIC_API_MODE=mock (default) → in-browser mock back end with demo data
 *   NEXT_PUBLIC_API_MODE=live           → real back end at NEXT_PUBLIC_API_BASE_URL
 */
if (typeof window !== 'undefined') {
  if (process.env.NEXT_PUBLIC_API_MODE === 'live') {
    setTransport(
      httpTransport({
        baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? '',
        getToken: () => window.sessionStorage.getItem('edge.token'),
      }),
    );
  } else {
    installMocks();
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => !(isApiError(err) && err.status < 500) && count < 2,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={qc}>
      <NuqsAdapter>
        <MotionConfig reducedMotion="user" transition={{ type: 'spring', stiffness: 380, damping: 34 }}>
          {children}
          <Toaster />
        </MotionConfig>
      </NuqsAdapter>
    </QueryClientProvider>
  );
}
