'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronRight, Mail, Phone, Search, SearchX, X } from 'lucide-react';
import { help, orders } from '@edge/api';
import { useApi } from '@/lib/api';
import { AhaOrb, Button, Card, ErrorState, IconTile, LiveStatus, PageHeader, Skeleton } from '@/components/ui';
import { Thumb, nbh } from '@/features/points/visuals';
import { TicketRow, keepBrand } from './shared';

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function HelpPage() {
  const { data, isPending, error, refetch } = useApi(help.home);
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim(), 200);
  const found = useApi(help.searchFaqs, { query: { q: dq || ' ' } }, { enabled: dq.length > 1, placeholderData: (p) => p });

  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="How can we " accent="help?" phoneTitle="Help centre">
        <div className="relative mt-5 lg:mt-7 lg:max-w-[calc(100%-412px)]">
          <label className="flex h-14 items-center gap-3 rounded-full bg-white px-5 shadow-card ring-1 ring-inset ring-line-strong transition focus-within:ring-2 focus-within:ring-burgundy">
            <Search className="size-5 shrink-0 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help, e.g. points not credited" aria-label="Search help" style={{ outline: 'none' }} className="h-full min-w-0 flex-1 bg-transparent t-body text-ink placeholder:text-ink-3" />
            {q && (
              <button type="button" aria-label="Clear" onClick={() => setQ('')} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                <X className="size-4" />
              </button>
            )}
          </label>
          <LiveStatus>{dq.length > 1 && found.data && !found.isPlaceholderData && (found.data.faqs.length ? `${found.data.faqs.length} answer${found.data.faqs.length === 1 ? '' : 's'}` : `Nothing for “${dq}”`)}</LiveStatus>
          <AnimatePresence>
            {dq.length > 1 && found.data && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3">
                <Card className="divide-y divide-line overflow-hidden">
                  {found.data.faqs.length === 0 ? (
                    <div className="flex items-center gap-3 px-5 py-4">
                      <SearchX className="size-5 text-ink-3" />
                      <p className="t-body-s text-ink-2">
                        Nothing for “{dq}”.{' '}
                        <Link href="/help/contact" className="font-bold text-burgundy hover:underline">
                          Ask our team
                        </Link>{' '}
                        or{' '}
                        <Link href={`/aha?q=${encodeURIComponent(dq)}`} className="font-bold text-burgundy hover:underline">
                          ask AHA!
                        </Link>
                      </p>
                    </div>
                  ) : (
                    found.data.faqs.map((f) => (
                      <Link key={f.id} href={`/help/${f.topicId}?faq=${f.id}`} transitionTypes={['nav-forward']} className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-canvas/70">
                        <span className="min-w-0 flex-1">
                          <span className="block t-body font-bold text-ink">{keepBrand(f.q)}</span>
                          <span className="line-clamp-1 t-body-s text-ink-2">{f.a.split('\n')[0]}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-ink-3" />
                      </Link>
                    ))
                  )}
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </PageHeader>

      <div className="container-edge pb-tabbar lg:pb-12">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <div className="flex min-w-0 flex-col gap-8 lg:gap-10">
              <RecentOrders />
              <section>
                <h2 className="mb-4 t-h3 text-ink">Browse by topic</h2>
                {/* Phone: one list. Web: four across. */}
                <Card className="divide-y divide-line overflow-hidden lg:hidden">
                  {(isPending ? Array.from({ length: 4 }, () => null) : data.topics).map((t, i) =>
                    t ? (
                      <Link key={t.id} href={`/help/${t.id}`} transitionTypes={['nav-forward']} className="flex min-h-[68px] items-center gap-3.5 px-4 py-3 active:bg-canvas">
                        <IconTile name={t.icon} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate t-body font-bold text-ink">{t.title}</span>
                          <span className="block truncate t-body-s text-ink-2">{t.sub}</span>
                        </span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3" />
                      </Link>
                    ) : (
                      <Skeleton key={i} className="mx-4 my-4 h-11" />
                    ),
                  )}
                </Card>
                <div className="hidden grid-cols-4 gap-4 lg:grid">
                  {(isPending ? Array.from({ length: 4 }, () => null) : data.topics).map((t, i) =>
                    t ? (
                      <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                        <Link href={`/help/${t.id}`} transitionTypes={['nav-forward']} className="group flex h-full flex-col rounded-lg border border-line bg-white p-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-raised lg:p-5">
                          <IconTile name={t.icon} />
                          <span className="mt-3 t-body font-bold text-ink">{t.title}</span>
                          <span className="mt-0.5 line-clamp-2 t-body-s text-ink-2">{t.sub}</span>
                          <span className="mt-auto pt-3 t-caption font-semibold text-ink-3">{t.faqCount} answers</span>
                        </Link>
                      </motion.div>
                    ) : (
                      <Skeleton key={i} className="h-[150px] rounded-lg" />
                    ),
                  )}
                </div>
              </section>

              <section>
                <h2 className="mb-4 t-h3 text-ink">Common questions</h2>
                <Card className="divide-y divide-line overflow-hidden">
                  {(isPending ? [null, null, null, null] : data.popular).map((f, i) =>
                    f ? (
                      <Link key={f.id} href={`/help/${f.topicId}?faq=${f.id}`} transitionTypes={['nav-forward']} className="group flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
                        <span className="t-body font-semibold text-ink">{keepBrand(f.q)}</span>
                        <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    ) : (
                      <Skeleton key={i} className="mx-5 my-4 h-5" />
                    ),
                  )}
                </Card>
              </section>
            </div>

            <aside className="mt-8 lg:mt-0">
              <div className="flex flex-col gap-6 lg:sticky lg:top-[96px]">
                <Requests />
                <Contact contact={data?.contact} />
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}

function RecentOrders() {
  const { data, isPending } = useApi(orders.listOrders, { query: { limit: 3 } });
  if (!isPending && !data?.items.length) return null;
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="t-h3 text-ink">Help with a recent order</h2>
        <Link href="/orders" className="relative max-lg:tap t-body-s font-bold text-burgundy hover:underline">
          All orders
        </Link>
      </div>
      <Card className="divide-y divide-line overflow-hidden">
        {isPending
          ? [0, 1, 2].map((i) => <Skeleton key={i} className="mx-4 my-4 h-10" />)
          : data!.items.map((o) => (
              <Link key={o.id} href={`/help/contact?order=${encodeURIComponent(o.id)}`} transitionTypes={['nav-forward']} className="group flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70">
                {o.image ? <Thumb src={o.image} alt="" size={44} /> : <IconTile name="package" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate t-body-s font-bold text-ink">{nbh(o.title)}</span>
                  <span className="block truncate t-caption text-ink-3">
                    {o.status.label} · {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </span>
                <span className="shrink-0 t-body-s font-bold text-burgundy">Get help</span>
              </Link>
            ))}
      </Card>
    </section>
  );
}

function Requests() {
  const { data, isPending } = useApi(help.listTickets);
  if (isPending) return <Skeleton className="h-[160px] rounded-lg" />;
  if (!data?.length) return null;
  return (
    <section id="requests" className="scroll-mt-[104px]">
      <h2 className="mb-3 t-h3 text-ink">Your requests</h2>
      <Card className="divide-y divide-line overflow-hidden">
        {data.slice(0, 4).map((t) => (
          <TicketRow key={t.id} t={t} />
        ))}
      </Card>
    </section>
  );
}

function Contact({ contact }: { contact?: { phone: string; phoneHours: string; email: string; responseTime: string } }) {
  return (
    <Card className="p-5 lg:p-6">
      <p className="t-h4 text-ink">Talk to us</p>
      <p className="mt-1 t-body-s text-ink-2">{contact?.responseTime ?? 'Requests are answered within 24 hours'}.</p>
      <div className="mt-4 flex flex-col gap-2.5">
        <Button href="/help/contact" full trailing={<ArrowRight className="size-4" />}>
          Raise a request
        </Button>
        <Button href={`/aha?q=${encodeURIComponent('I need help with')}`} variant="secondary" full leading={<AhaOrb size={24} />} transitionTypes={['nav-up']}>
          Chat with AHA!
        </Button>
      </div>
      <div className="mt-5 space-y-3 border-t border-line pt-4">
        <a href={`tel:${(contact?.phone ?? '1860 419 5555').replace(/\s/g, '')}`} className="relative max-lg:tap flex items-center gap-3 rounded-md transition hover:text-burgundy">
          <span className="grid size-9 place-items-center rounded-full bg-blush text-burgundy">
            <Phone className="size-4" />
          </span>
          <span>
            <span className="block t-body font-bold text-ink">{contact?.phone ?? '1860 419 5555'}</span>
            <span className="block t-caption text-ink-3">{contact?.phoneHours ?? '24×7'}</span>
          </span>
        </a>
        <a href={`mailto:${contact?.email ?? 'edge.rewards@axisbank.com'}`} className="relative max-lg:tap flex items-center gap-3 rounded-md transition hover:text-burgundy">
          <span className="grid size-9 place-items-center rounded-full bg-blush text-burgundy">
            <Mail className="size-4" />
          </span>
          <span className="block min-w-0 truncate t-body-s font-semibold text-ink">{contact?.email ?? 'edge.rewards@axisbank.com'}</span>
        </a>
      </div>
    </Card>
  );
}
