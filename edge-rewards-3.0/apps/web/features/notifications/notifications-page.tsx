'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useQueryClient } from '@tanstack/react-query';
import { BellOff, CheckCheck, Eye, Package, Plane, ReceiptIndianRupee as Receipt, Settings2, Tag } from 'lucide-react';
import { call, notifications, type Notification } from '@edge/api';
import { fmtTime } from '@edge/core';
import { apiKey, useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { AhaOrb, Button, Card, Coin, EmptyState, ErrorState, PageHeader, Segmented, Skeleton, toast } from '@/components/ui';
import { Thumb, useHydrated } from '@/features/points/visuals';

type List = { items: Notification[]; unread: number };
const KEY = apiKey(notifications.listNotifications);

const KIND_ICON = { order: Package, travel: Plane, bill: Receipt, offer: Tag } as const;

function Leading({ n }: { n: Notification }) {
  if (n.kind === 'aha') return <AhaOrb size={44} />;
  if (n.image) return <Thumb src={n.image} alt="" size={44} />;
  if (n.kind === 'points')
    return (
      <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush">
        <Coin size={24} />
      </span>
    );
  const Icon = KIND_ICON[n.kind];
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-blush text-burgundy">
      <Icon className="size-5" />
    </span>
  );
}

function bucket(iso: string, now: Date) {
  const d = new Date(iso);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  if (t >= start) return 'Today';
  if (t >= start - 86_400_000) return 'Yesterday';
  if (t >= start - 6 * 86_400_000) return 'Earlier this week';
  return 'Earlier';
}

function when(iso: string, now: Date | null) {
  if (!now) return '';
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 0) return fmtTime(iso);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const b = bucket(iso, now);
  if (b === 'Today') return fmtTime(iso);
  if (b === 'Yesterday') return `Yesterday, ${fmtTime(iso)}`;
  return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function NotificationsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const hydrated = useHydrated();
  const q = useApi(notifications.listNotifications);
  // The header bell shares this query, so it may already be cached when the page hydrates: render it after hydration.
  const data = hydrated ? q.data : undefined;
  const isPending = !hydrated || q.isPending;
  const { error, refetch } = q;
  const now = useClientValue(() => new Date());
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const patch = (fn: (l: List) => List) => qc.setQueryData<List>(KEY, (old) => (old ? fn(old) : old));

  const open = async (n: Notification) => {
    if (!n.read) {
      patch((l) => ({ items: l.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)), unread: Math.max(0, l.unread - 1) }));
      call(notifications.markRead, { params: { id: n.id } }).catch(() => qc.invalidateQueries({ queryKey: KEY }));
    }
    if (n.href) router.push(n.href, { transitionTypes: ['nav-forward'] } as never);
  };

  const readAll = async () => {
    const before = qc.getQueryData<List>(KEY);
    patch((l) => ({ items: l.items.map((x) => ({ ...x, read: true })), unread: 0 }));
    try {
      await call(notifications.markAllRead);
      toast.success('All caught up');
    } catch (e) {
      if (before) qc.setQueryData(KEY, before);
      toast.error((e as Error).message);
    }
  };

  const items = useMemo(() => (data?.items ?? []).filter((n) => (filter === 'unread' ? !n.read : true)), [data, filter]);
  const groups = useMemo(() => {
    if (!now) return [];
    const out: { label: string; items: Notification[] }[] = [];
    for (const n of items) {
      const b = bucket(n.at, now);
      const g = out[out.length - 1];
      if (g && g.label === b) g.items.push(n);
      else out.push({ label: b, items: [n] });
    }
    return out;
  }, [items, now]);

  const unread = data?.unread ?? 0;

  return (
    <>
      <PageHeader
        back={{ href: '/', label: 'Home' }}
        eyebrow="EDGE REWARDS"
        lead="Your "
        accent="notifications"
        phoneTitle="Notifications"
        phoneActions={[{ icon: <CheckCheck />, label: 'Mark all read', onClick: () => void readAll() }]}
        actions={
          <Button variant="secondary" size="md" leading={<CheckCheck className="size-[18px]" />} onClick={readAll} disabled={!unread}>
            Mark all read
          </Button>
        }
      />
      <div className="container-edge pb-tabbar lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
          <div className="min-w-0">
            <Segmented
              options={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: <span className="whitespace-nowrap">{unread ? `Unread · ${unread}` : 'Unread'}</span> },
              ]}
              value={filter}
              onChange={setFilter}
            />
            <div className="mt-5">
              {error ? (
                <Card>
                  <ErrorState error={error} onRetry={refetch} />
                </Card>
              ) : isPending || !now ? (
                <Card className="divide-y divide-line">
                  {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className="flex gap-3.5 px-4 py-4 lg:px-5">
                      <Skeleton className="size-11 rounded-[14px]" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/5" />
                        <Skeleton className="h-3.5 w-4/5" />
                      </div>
                    </div>
                  ))}
                </Card>
              ) : groups.length === 0 ? (
                <Card>
                  {filter === 'unread' ? (
                    <EmptyState icon={<Eye />} title="No unread notifications" body="You have seen everything. Nice." action={<Button variant="secondary" onClick={() => setFilter('all')}>Show all</Button>} />
                  ) : (
                    <EmptyState icon={<BellOff />} title="You’re all caught up" body="Order updates, AHA! alerts and offers will show up here." />
                  )}
                </Card>
              ) : (
                <div className="flex flex-col gap-6">
                  {groups.map((g) => (
                    <section key={g.label} aria-label={g.label}>
                      <h2 className="mb-2 t-eyebrow text-ink-3">{g.label}</h2>
                      <Card className="divide-y divide-line overflow-hidden">
                        <AnimatePresence initial={false}>
                          {g.items.map((n, i) => (
                            <motion.button
                              key={n.id}
                              type="button"
                              layout
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }}
                              exit={{ opacity: 0, height: 0 }}
                              onClick={() => open(n)}
                              className={cn('relative flex w-full items-start gap-3.5 px-4 py-4 text-left transition-colors hover:bg-canvas/70 active:bg-canvas lg:px-5', !n.read && 'bg-blush/45')}
                            >
                              <Leading n={n} />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start justify-between gap-3">
                                  <span className={cn('min-w-0 t-body text-ink text-pretty', n.read ? 'font-semibold' : 'font-bold')}>{n.title}</span>
                                  <span className="mt-0.5 hidden shrink-0 items-center gap-2 t-caption text-ink-3 lg:flex">
                                    {!n.read && <span className="size-2 rounded-full bg-pink" aria-label="Unread" />}
                                    {when(n.at, now)}
                                  </span>
                                </span>
                                <span className="mt-0.5 line-clamp-2 t-body-s text-ink-2 text-pretty">{n.body}</span>
                                <span className="mt-1 flex items-center gap-2 t-caption text-ink-3 lg:hidden">
                                  {!n.read && <span className="size-2 rounded-full bg-pink" aria-label="Unread" />}
                                  {when(n.at, now)}
                                </span>
                              </span>
                            </motion.button>
                          ))}
                        </AnimatePresence>
                      </Card>
                    </section>
                  ))}
                </div>
              )}
            </div>
          </div>
          <aside className="mt-8 lg:mt-0">
            <div className="flex flex-col gap-5 lg:sticky lg:top-[136px]">
              <Card className="p-5 lg:p-6">
                <div className="flex items-center gap-3">
                  <AhaOrb size={40} />
                  <p className="t-h4 text-ink">AHA! is watching</p>
                </div>
                <p className="mt-2 t-body-s text-ink-2">Fare drops, renewals and expiring points. AHA! tells you before it matters.</p>
                <Link href="/aha/watch" className="tap-target mt-3 inline-flex t-body-s font-bold text-burgundy hover:underline">
                  See what AHA! tracks
                </Link>
              </Card>
              <Link href="/account/preferences" className="flex items-center gap-3 rounded-lg border border-line bg-white px-4 py-3.5 shadow-card transition hover:border-line-strong">
                <span className="grid size-10 place-items-center rounded-[12px] bg-blush text-burgundy">
                  <Settings2 className="size-[19px]" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block t-body font-bold text-ink">Notification settings</span>
                  <span className="block t-body-s text-ink-2">Push, SMS, email, WhatsApp</span>
                </span>
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
