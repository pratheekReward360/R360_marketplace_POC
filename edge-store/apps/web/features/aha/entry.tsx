'use client';

import { useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui';
import { AhaChat } from './chat-page';

/** /aha and /aha?q=… (a new conversation that starts with that prompt). */
export function AhaChatEntry() {
  const q = useSearchParams().get('q');
  return <AhaChat initialId={null} initialPrompt={q?.trim() || null} />;
}

/** Static shell while the chat loads (same frame as the chat, so nothing jumps). */
export function AhaChatShell() {
  return (
    <div className="flex h-[calc(100dvh-var(--floor))] flex-col bg-canvas" aria-busy>
      <div className="hidden h-[68px] border-b border-line bg-white lg:block" />
      <div className="h-14 border-b border-line bg-white lg:hidden" />
      <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col justify-center gap-3 px-4">
        <Skeleton className="size-16 rounded-full" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
      </div>
    </div>
  );
}
