'use client';

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { ChevronRight, ReceiptIndianRupee as Receipt, Search, X } from 'lucide-react';
import { bills } from '@edge/api';
import { fmtDayMonth, fmtINR, fmtNum, pointsToInr } from '@edge/core';
import { useApi, useApiPages } from '@/lib/api';
import { Button, Card, Chip, ChipRow, EmptyState, ErrorState, KV, PageHeader, TextField } from '@/components/ui';
import { BbpsNote, BillerMark, PaidWith, RowsSkeleton, TwoCol } from './shared';

// Short chip names keep the filter row on one line down to 1280px wide.
const SHORT: Partial<Record<bills.BillCategoryId, string>> = { mobile: 'Mobile', broadband: 'Internet', gas: 'Gas', 'credit-card': 'Cards', municipal: 'Tax' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function HistoryPage() {
  const [cat, setCat] = useState<bills.BillCategoryId | null>(null);
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q.trim());
  const input = { query: { limit: 20, ...(cat ? { category: cat } : {}), ...(dq ? { q: dq } : {}) } };
  const pages = useApiPages(bills.payments, input);
  const { data: all } = useApi(bills.payments, { query: { limit: 1 } });
  const items = useMemo(() => pages.data?.pages.flatMap((p) => p.items) ?? [], [pages.data]);
  const groups = useMemo(() => {
    const m = new Map<string, bills.BillReceipt[]>();
    for (const r of items) {
      const d = new Date(r.paidAt);
      const k = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()];
  }, [items]);
  const totals = all?.totals;
  const filtered = !!cat || !!dq;

  return (
    <>
      <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Bill Pay" lead="Payment " accent="history" phoneTitle="Payment history" sub="Every bill you paid through EDGE REWARDS, with its BBPS receipt." />
      <div className="container-edge pb-16">
        <TwoCol
          main={
            <section aria-label="Payments">
              <TextField
                aria-label="Search payments"
                placeholder="Search by biller or BBPS reference"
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
              <ChipRow className="mb-5 mt-3">
                <Chip selected={!cat} onClick={() => setCat(null)} count={all?.total}>
                  All
                </Chip>
                {(all?.categories ?? []).map((c) => (
                  <Chip key={c.id} selected={cat === c.id} onClick={() => setCat(cat === c.id ? null : c.id)}>
                    {SHORT[c.id] ?? c.name}
                  </Chip>
                ))}
              </ChipRow>
              {pages.error ? (
                <ErrorState error={pages.error} onRetry={() => pages.refetch()} />
              ) : pages.isPending ? (
                <RowsSkeleton rows={6} />
              ) : items.length === 0 ? (
                <Card>
                  <EmptyState
                    icon={<Receipt />}
                    title={filtered ? 'No payments match' : 'No bill payments yet'}
                    body={filtered ? 'Try another category or search term.' : 'Pay a bill and its receipt will show up here.'}
                    action={
                      filtered ? (
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setQ('');
                            setCat(null);
                          }}
                        >
                          Clear filters
                        </Button>
                      ) : (
                        <Button href="/bills">Pay a bill</Button>
                      )
                    }
                  />
                </Card>
              ) : (
                <div className="space-y-6">
                  {groups.map(([month, rows]) => (
                    <div key={month}>
                      <div className="mb-2 flex items-baseline justify-between pr-4 sm:pr-[50px] lg:pr-[54px]">
                        <h2 className="t-eyebrow text-ink-3">{month}</h2>
                        <span className="t-num t-caption font-bold text-ink-2">{fmtINR(rows.reduce((s, r) => s + r.amountInr, 0))}</span>
                      </div>
                      <Card className="divide-y divide-line overflow-hidden">
                        {rows.map((r) => (
                          <Link key={r.id} href={`/bills/receipts/${r.id}`} transitionTypes={['nav-forward']} className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/60 lg:px-5">
                            <BillerMark logo={r.logo} icon={r.icon} name={r.billerName} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate t-body font-bold text-ink">{r.billerName}</span>
                              <span className="flex items-center gap-1 truncate t-body-s text-ink-2">
                                <PaidWith r={r} />
                                {r.autopay && <span>· Autopay</span>}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block t-num t-body font-bold text-ink">{fmtINR(r.amountInr)}</span>
                              <span className="block t-caption text-ink-3">{fmtDayMonth(r.paidAt)}</span>
                            </span>
                            <ChevronRight className="size-5 shrink-0 text-ink-3 max-sm:hidden" aria-hidden />
                          </Link>
                        ))}
                      </Card>
                    </div>
                  ))}
                  {pages.hasNextPage && (
                    <div className="flex justify-center">
                      <Button variant="secondary" loading={pages.isFetchingNextPage} onClick={() => pages.fetchNextPage()}>
                        Show older payments
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </section>
          }
          rail={
            <Card className="p-5">
              <p className="t-eyebrow text-ink-3">This year</p>
              <p className="mt-1.5 t-num t-h2 font-bold !leading-none text-ink">{totals ? fmtINR(totals.paidInr) : '—'}</p>
              <p className="mt-1 t-body-s text-ink-2">paid in bills through EDGE REWARDS</p>
              <div className="mt-4 border-t border-line pt-3">
                <KV label="Paid with points" value={totals ? `${fmtNum(totals.pointsUsed)} pts · ${fmtINR(pointsToInr(totals.pointsUsed))}` : '—'} />
                <KV label="Points earned on card" value={totals ? `+${fmtNum(totals.earnedPoints)} pts` : '—'} />
              </div>
              <BbpsNote className="mt-4" />
            </Card>
          }
        />
      </div>
    </>
  );
}
