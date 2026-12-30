'use client';

import Link from 'next/link';
import { MessageCircle, Search, SquarePen } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { aha } from '@edge/api';
import { fmtTime } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, TextField } from '@/components/ui';
import { AhaIconTile, MiniOrb, nb, topicIcon } from './bits';
import { AhaWebBar } from './chrome';
import { WatchSnapshot } from './watch-page';

function groupLabel(iso: string, now: Date) {
  const d = new Date(iso);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 864e5);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return 'This week';
  if (diff < 31) return 'This month';
  return 'Earlier';
}

function when(iso: string, now: Date) {
  const g = groupLabel(iso, now);
  if (g === 'Today' || g === 'Yesterday') return fmtTime(iso);
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** /aha/history — past conversations, searchable, grouped by day. */
export function AhaHistoryPage() {
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q.trim());
  const now = useClientValue(() => new Date());
  const { data, isPending, error, refetch } = useApi(aha.listConversations, { query: { limit: 50, ...(dq ? { q: dq } : {}) } }, { placeholderData: (prev) => prev });
  const items = data?.items ?? [];
  const groups: { label: string; items: aha.ConversationSummary[] }[] = [];
  if (now)
    for (const c of items) {
      const label = groupLabel(c.updatedAt, now);
      const g = groups.find((x) => x.label === label);
      if (g) g.items.push(c);
      else groups.push({ label, items: [c] });
    }

  return (
    <div className="min-h-dvh bg-canvas">
      <AhaWebBar active="history" />
      <PageHeader
        back={{ href: '/aha', label: 'AHA!' }}
        className="lg:[&>div>a:first-child]:!hidden"
        lead="Your "
        accent="conversations"
        phoneTitle="Conversations"
        sub="Pick up where you left off. AHA! remembers the plan, the prices and what you decided."
        phoneActions={[{ icon: <SquarePen />, label: 'New chat', href: '/aha' }]}
      />
      <div className="container-edge pb-16 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div>
          <TextField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your chats" aria-label="Search your chats" leading={<Search className="size-[18px]" />} className="mb-5" type="search" />
          {error ? (
            <Card>
              <ErrorState error={error} onRetry={() => refetch()} />
            </Card>
          ) : isPending || !now ? (
            <Card className="divide-y divide-line">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="flex items-center gap-3.5 px-4 py-4 lg:px-5">
                  <Skeleton className="size-11 rounded-[14px]" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3.5 w-3/4" />
                  </div>
                </div>
              ))}
            </Card>
          ) : items.length === 0 ? (
            <Card>
              {dq ? (
                <EmptyState icon={<Search />} title="No chats match that" body={`Nothing about “${dq}” yet. Ask AHA! instead?`} action={<Button href={`/aha?q=${encodeURIComponent(dq)}`} leading={<MiniOrb size={26} />}>Ask AHA!</Button>} />
              ) : (
                <EmptyState icon={<MessageCircle />} title="No conversations yet" body="Ask AHA! to plan a trip, find the best use of your points or pay a bill." action={<Button href="/aha" leading={<MiniOrb size={26} />}>Ask AHA!</Button>} />
              )}
            </Card>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <section key={g.label}>
                  <h2 className="mb-2 px-1 t-eyebrow text-ink-3">{g.label}</h2>
                  <Card className="divide-y divide-line overflow-hidden">
                    {g.items.map((c) => (
                      <Link key={c.id} href={`/aha/${c.id}`} transitionTypes={['nav-forward']} className="flex items-start gap-3.5 px-4 py-4 transition-colors hover:bg-canvas/70 lg:px-5">
                        <AhaIconTile name={topicIcon[c.topic]} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="truncate t-body font-bold text-ink">{c.title}</span>
                            <span className="t-num shrink-0 t-caption text-ink-3">{when(c.updatedAt, now!)}</span>
                          </span>
                          <span className="mt-0.5 line-clamp-2 t-body-s text-ink-2 text-pretty">{nb(c.preview)}</span>
                        </span>
                      </Link>
                    ))}
                  </Card>
                </section>
              ))}
            </div>
          )}
        </div>
        <aside className="mt-8 lg:sticky lg:top-[100px] lg:mt-0 lg:self-start">
          <WatchSnapshot />
        </aside>
      </div>
    </div>
  );
}
