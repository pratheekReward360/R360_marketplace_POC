'use client';

import Link from 'next/link';
import { use, useDeferredValue, useMemo, useState } from 'react';
import { ChevronRight, MapPin, Search, X } from 'lucide-react';
import { bills } from '@edge/api';
import { fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, EmptyState, ErrorState, PageHeader, Select, Skeleton, TextField } from '@/components/ui';
import { BbpsNote, BillerMark, BillIcon, CardTitle, CATEGORY_TITLE, RowsSkeleton, StatusText, TwoCol } from './shared';

export function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = use(params);
  const valid = bills.BillCategoryId.safeParse(category);
  if (!valid.success) {
    return (
      <>
        <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Bill Pay" lead="Category " accent="not found" />
        <div className="container-edge pb-16">
          <EmptyState icon={<Search />} title="We don't have this category yet" body="Pick one from Bill Pay to see its billers." action={<Button href="/bills#categories">See all categories</Button>} />
        </div>
      </>
    );
  }
  return <CategoryBody id={valid.data} />;
}

function CategoryBody({ id }: { id: bills.BillCategoryId }) {
  const [state, setState] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const query = { category: id, ...(state ? { state } : {}), ...(dq.trim() ? { q: dq.trim() } : {}) };
  const { data, error, refetch, isPending } = useApi(bills.billers, { query }, { placeholderData: (prev) => prev });
  const { data: ov } = useApi(bills.overview);
  const effectiveState = data?.state ?? null;
  const list = data?.items ?? [];
  const saved = useMemo(() => (ov?.accounts ?? []).filter((a) => a.category === id), [ov, id]);
  const savedBy = useMemo(() => new Map(saved.map((a) => [a.billerId, a])), [saved]);
  // The rail only lists saved billers the list isn't already showing (e.g. another state, or filtered by search).
  const savedHidden = saved.filter((a) => !list.some((b) => b.id === a.billerId));
  const t = CATEGORY_TITLE[id];

  return (
    <>
      <PageHeader
        back={{ href: '/bills', label: 'Bill Pay' }}
        eyebrow="Bill Pay"
        lead={t.lead}
        accent={t.accent}
        phoneTitle={data?.category.name ?? 'Billers'}
        sub={
          data
            ? data.category.byState && effectiveState && effectiveState !== 'all'
              ? `${list.length} in ${effectiveState} · ${data.category.billers} across India`
              : `${data.category.billers} billers on Bharat BillPay`
            : ' '
        }
      />
      <div className="container-edge pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <TwoCol
            main={
              <section aria-label="Billers">
                <div className={cn('mb-4 grid gap-3', data?.category.byState && 'sm:grid-cols-[1fr_240px]')}>
                  <TextField
                    aria-label="Search billers"
                    placeholder={`Search ${data?.category.name.toLowerCase() ?? ''} billers`}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    leading={<Search className="size-[18px]" />}
                    trailing={
                      q ? (
                        <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="tap-target grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                          <X className="size-4" />
                        </button>
                      ) : undefined
                    }
                  />
                  {data?.category.byState && (
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-[18px] -translate-y-1/2 text-ink-3" />
                      <Select
                        aria-label="State"
                        value={effectiveState ?? ''}
                        onChange={(e) => setState(e.target.value)}
                        options={[{ value: 'all', label: 'All states' }, ...data.states.map((s) => ({ value: s, label: s }))]}
                        className="[&_select]:pl-11"
                      />
                    </div>
                  )}
                </div>
                {isPending && !data ? (
                  <RowsSkeleton rows={6} />
                ) : list.length === 0 ? (
                  <Card>
                    <EmptyState
                      icon={<Search />}
                      title={q ? `No billers match “${q}”` : 'No billers here yet'}
                      body={data?.category.byState ? 'Try another state, or check the spelling on your bill.' : 'Check the spelling on your bill and try again.'}
                      action={
                        q ? (
                          <Button variant="secondary" onClick={() => setQ('')}>
                            Clear search
                          </Button>
                        ) : undefined
                      }
                    />
                  </Card>
                ) : (
                  <Card className="divide-y divide-line overflow-hidden">
                    {list.map((b) => {
                      const acc = savedBy.get(b.id);
                      return (
                        <Link key={b.id} href={acc ? acc.href : b.href} transitionTypes={['nav-forward']} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/60 lg:px-5">
                          <BillerMark logo={b.logo} icon={b.icon} name={b.name} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate t-body font-bold text-ink">{acc ? acc.billerName : b.name}</span>
                            {acc ? (
                              <span className="flex items-center gap-1.5 truncate t-body-s">
                                <span className="font-bold text-burgundy">Saved</span>
                                <span className="text-ink-3">·</span>
                                <StatusText account={acc} size="body-s" />
                              </span>
                            ) : (
                              <span className="block truncate t-body-s text-ink-2">
                                {b.id === 'axis-credit-card' ? 'Pay with EDGE REWARD Points' : b.states ? b.states.join(', ') : 'All India'}
                                {b.mode === 'recharge' ? ' · Recharge' : ''}
                              </span>
                            )}
                          </span>
                          <ChevronRight className="size-5 shrink-0 text-ink-3" aria-hidden />
                        </Link>
                      );
                    })}
                  </Card>
                )}
              </section>
            }
            rail={
              <>
                {savedHidden.length > 0 && (
                  <Card className="max-lg:hidden overflow-hidden">
                    <CardTitle>Already saved</CardTitle>
                    <div className="divide-y divide-line border-t border-line">
                      {savedHidden.map((a) => (
                        <Link key={a.id} href={a.href} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 lg:px-5">
                          <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} size={36} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate t-body-s font-bold text-ink">{a.billerName}</span>
                            <StatusText account={a} />
                          </span>
                          <span className="t-num t-body-s font-bold text-ink">{a.bill ? fmtINR(a.bill.amountInr) : a.balanceInr !== null ? fmtINR(a.balanceInr) : ''}</span>
                        </Link>
                      ))}
                    </div>
                  </Card>
                )}
                <Card className="p-5">
                  {data ? <BillIcon name={data.category.icon} /> : <Skeleton className="size-11 rounded-[14px]" />}
                  <p className="mt-3 t-h4 text-ink">Can’t find your biller?</p>
                  <p className="mt-1 t-body-s text-ink-2">Search by the name printed on your bill. {data?.category.byState ? 'Utilities are listed by the state they serve.' : 'New billers join Bharat BillPay every week.'}</p>
                  <BbpsNote className="mt-4" />
                </Card>
              </>
            }
          />
        )}
      </div>
    </>
  );
}

export function CategorySkeleton() {
  return (
    <div className="container-edge pt-24">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-8 h-12 w-full max-w-[600px]" />
      <RowsSkeleton rows={6} className="mt-4 max-w-[860px]" />
    </div>
  );
}
