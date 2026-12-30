'use client';

import { motion } from 'motion/react';
import { Plane } from 'lucide-react';
import { useState } from 'react';
import { miles } from '@edge/api';
import { fmtDayMonth, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { nb, useMounted } from '@/features/deals/kit';
import { AhaTip, Badge, BrandLogo, Button, Card, Chip, ChipRow, EmptyState, ErrorState, ListRow, PageHeader, Skeleton } from '@/components/ui';

type Filter = 'all' | 'in_progress' | 'credited';

export function HistoryPage() {
  const [filter, setFilter] = useState<Filter>('all');
  // One request; filter and count on the client so every tab shows its count (like the Deal tracker).
  const { data, isPending, error, refetch } = useApi(miles.listTransfers, { query: { limit: 100 } }, { refetchInterval: (q) => (q.state.data?.items.some((t) => t.state !== 'credited') ? 3000 : false) });
  const all = data?.items ?? [];
  const open = all.filter((t) => t.state !== 'credited');
  const done = all.filter((t) => t.state === 'credited');
  const shown = filter === 'all' ? all : filter === 'credited' ? done : open;
  const mounted = useMounted();
  const { data: wallet } = useWallet();
  const w = mounted ? wallet : undefined;
  const groups = group(shown);

  return (
    <>
      <PageHeader
        back={{ href: '/miles', label: 'Points/Miles Transfer' }}
        eyebrow="Points/Miles Transfer"
        lead="Transfer "
        accent="history"
        phoneTitle="Transfer history"
        sub={data ? `${data.totals.count} ${data.totals.count === 1 ? 'transfer' : 'transfers'} · ${fmtNum(data.totals.miles)} EDGE Miles moved` : ' '}
      />
      <div className="container-edge pb-12 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="min-w-0">
            <ChipRow>
              <Chip selected={filter === 'all'} onClick={() => setFilter('all')} count={data ? all.length : undefined}>
                All
              </Chip>
              <Chip selected={filter === 'in_progress'} onClick={() => setFilter('in_progress')} count={data ? open.length : undefined}>
                In progress
              </Chip>
              <Chip selected={filter === 'credited'} onClick={() => setFilter('credited')} count={data ? done.length : undefined}>
                Credited
              </Chip>
            </ChipRow>
            <div className="mt-5 space-y-6">
              {error ? (
                <ErrorState error={error} onRetry={refetch} />
              ) : isPending ? (
                <Card className="divide-y divide-line">
                  {Array.from({ length: 3 }, (_, i) => (
                    <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
                      <Skeleton className="size-11 rounded-[22%]" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-3 w-28" />
                      </div>
                    </div>
                  ))}
                </Card>
              ) : groups.length ? (
                groups.map(([month, items]) => (
                  <section key={month}>
                    <h2 className="mb-2 t-eyebrow text-ink-3">{month}</h2>
                    <Card className="divide-y divide-line overflow-hidden">
                      {items.map((t, i) => (
                        <motion.div key={t.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}>
                          <ListRow
                            href={t.href}
                            leading={<BrandLogo src={t.partner.logo} name={t.partner.name} size={44} />}
                            title={nb(`${fmtNum(t.partnerMiles)} ${t.partner.unit}`)}
                            sub={`${fmtDayMonth(t.createdAt)} · ${fmtNum(t.miles)} EDGE Miles`}
                            trailing={<Badge tone={t.status.tone}>{t.status.label}</Badge>}
                          />
                        </motion.div>
                      ))}
                    </Card>
                  </section>
                ))
              ) : (
                <Card>
                  <EmptyState
                    icon={<Plane />}
                    title={filter === 'all' ? 'No transfers yet' : filter === 'in_progress' ? 'Nothing in progress' : 'Nothing credited yet'}
                    body={filter === 'all' ? 'Move EDGE Miles to KrisFlyer, Air India and five more partners at 1 : 2.' : 'Switch to All to see every transfer.'}
                    action={filter === 'all' ? <Button href="/miles">Start a transfer</Button> : <Button variant="secondary" onClick={() => setFilter('all')}>Show all</Button>}
                  />
                </Card>
              )}
            </div>
          </div>
          <aside className="mt-6 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            <Card className="p-5 lg:p-6">
              <p className="t-eyebrow text-ink-3">EDGE Miles you can transfer</p>
              <p className="mt-1 t-stat-l text-ink">{w ? fmtNum(w.miles) : '—'}</p>
              <p className="t-body-s text-ink-2">Up to {w ? fmtNum(w.miles * 2) : '—'} partner miles at 1 : 2</p>
              <Button href="/miles" full className="mt-4">
                Start a transfer
              </Button>
            </Card>
            <AhaTip>Most transfers reach the partner within 24 hours. Hotels can take up to 3 working days.</AhaTip>
          </aside>
        </div>
      </div>
    </>
  );
}

function group(items: miles.Transfer[]) {
  const map = new Map<string, miles.Transfer[]>();
  for (const t of items) {
    const k = new Date(t.createdAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    map.set(k, [...(map.get(k) ?? []), t]);
  }
  return [...map.entries()];
}
