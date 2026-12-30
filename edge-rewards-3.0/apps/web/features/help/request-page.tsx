'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { use, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, FileQuestion, SendHorizontal } from 'lucide-react';
import { help, isApiError } from '@edge/api';
import { fmtTime } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Confetti, Divider, EmptyState, ErrorState, KV, PageHeader, Skeleton, SuccessTick, Timeline, toast } from '@/components/ui';
import { Thumb, nbh } from '@/features/points/visuals';

const KIND: Record<string, string> = { store: 'Reward Store order', voucher: 'Gift voucher', flight: 'Flight booking', hotel: 'Hotel booking', experience: 'Experience', bill: 'Bill payment', card_bill: 'Card bill payment', transfer: 'Miles transfer', subscription: 'Subscription' };

const when = (iso: string) => `${new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(iso)}`;

export function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = useSearchParams().get('new') === '1';
  const { data: t, isPending, error, refetch } = useApi(help.getTicket, { params: { id } }, { refetchInterval: (q) => (q.state.data && q.state.data.status.code !== 'resolved' ? 15_000 : false) });
  const [draft, setDraft] = useState('');
  const reply = useApiMutation(help.replyTicket, {
    invalidates: [help.getTicket, help.listTickets],
    onSuccess: () => setDraft(''),
    onError: (e) => toast.error(e.message),
  });

  if (error && isApiError(error) && error.status === 404)
    return (
      <>
        <PageHeader back={{ href: '/help', label: 'Help centre' }} eyebrow="Service request" lead="Request " accent="not found" />
        <div className="container-edge pb-16">
          <Card>
            <EmptyState icon={<FileQuestion />} title="We couldn’t find that request" body="Check the reference, or see all your requests in the help centre." action={<Button href="/help#requests">Your requests</Button>} />
          </Card>
        </div>
      </>
    );

  const resolved = t?.status.code === 'resolved';

  return (
    <>
      <PageHeader back={{ href: '/help', label: 'Help centre' }} eyebrow={`Service request · ${id}`} lead={resolved ? 'Request ' : 'We’re '} accent={t ? (resolved ? 'resolved' : 'on it') : ''} phoneTitle={t ? (resolved ? 'Request resolved' : 'Your request') : 'Service request'} />
      <div className="container-edge pb-tabbar lg:pb-16">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <div className="flex min-w-0 flex-col gap-6">
              {isNew && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                  <Confetti />
                  <Card className="flex items-center gap-4 p-5">
                    <SuccessTick size={56} />
                    <div>
                      <p className="t-h4 text-ink">Request raised</p>
                      <p className="t-body-s text-ink-2">A person picks it up within a minute. We’ll update you here, by SMS and by email.</p>
                    </div>
                  </Card>
                </motion.div>
              )}

              {/* Summary */}
              <Card className="overflow-hidden p-5 lg:p-6">
                {isPending || !t ? (
                  <>
                    <Skeleton className="h-6 w-3/5" />
                    <Skeleton className="mt-3 h-4 w-2/5" />
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="t-h4 text-ink">{nbh(t.subject)}</p>
                        <p className="mt-1 t-body-s text-ink-2">Raised {when(t.createdAt)}</p>
                      </div>
                      <Badge tone={t.status.tone}>{t.status.label}</Badge>
                    </div>
                    {t.order && (
                      <Link href={t.order.href} transitionTypes={['nav-forward']} className="group -mx-5 -mb-5 mt-5 flex items-center gap-3.5 border-t border-line px-5 py-4 transition-colors hover:bg-canvas/70 lg:-mx-6 lg:-mb-6 lg:px-6">
                        {t.order.image && <Thumb src={t.order.image} alt="" size={44} />}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate t-body-s font-bold text-ink">{nbh(t.order.title)}</span>
                          <span className="block t-caption text-ink-3">{KIND[t.order.kind] ?? 'Order'} · view details</span>
                        </span>
                        <ArrowRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    )}
                  </>
                )}
              </Card>

              {/* Conversation */}
              <section>
                <h2 className="mb-3 t-h3 text-ink">Conversation</h2>
                <Card className="p-4 lg:p-6">
                  {isPending || !t ? (
                    <div className="space-y-4">
                      <Skeleton className="ml-auto h-16 w-3/4 rounded-xl" />
                      <Skeleton className="h-16 w-3/4 rounded-xl" />
                    </div>
                  ) : (
                    <ol className="flex flex-col gap-4">
                      <AnimatePresence initial={false}>
                        {t.messages.map((m) => {
                          const me = m.from === 'customer';
                          return (
                            <motion.li key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn('flex flex-col', me ? 'items-end' : 'items-start')}>
                              <div className={cn('max-w-[85%] rounded-2xl px-4 py-3 t-body lg:max-w-[75%]', me ? 'rounded-br-md bg-burgundy text-white' : 'rounded-bl-md bg-lavender text-ink')}>{m.body}</div>
                              <span className="mt-1 px-1 t-caption text-ink-3">
                                {me ? 'You' : m.name} · {when(m.at)}
                              </span>
                            </motion.li>
                          );
                        })}
                      </AnimatePresence>
                      {!resolved && t.messages[t.messages.length - 1]?.from === 'customer' && (
                        <li className="flex items-center gap-2 t-caption text-ink-3" aria-live="polite">
                          <span className="flex gap-1">
                            {[0, 1, 2].map((i) => (
                              <motion.span key={i} className="size-1.5 rounded-full bg-ink-3" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }} />
                            ))}
                          </span>
                          EDGE REWARDS care will reply here
                        </li>
                      )}
                    </ol>
                  )}
                  {t && !resolved && (
                    <form
                      className="mt-5 flex items-end gap-2 border-t border-line pt-4"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (draft.trim().length >= 2) reply.mutate({ params: { id }, body: { body: draft.trim() } });
                      }}
                    >
                      <label className="flex min-w-0 flex-1">
                        <span className="sr-only">Add a message</span>
                        <textarea
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          rows={1}
                          maxLength={1000}
                          placeholder="Add a message"
                          className="block max-h-40 min-h-11 w-full resize-none rounded-md bg-white px-3.5 py-2.5 t-body text-ink ring-1 ring-inset ring-line-strong outline-none transition placeholder:text-ink-3 focus:ring-2 focus:ring-burgundy [field-sizing:content]"
                          style={{ outline: 'none' }}
                        />
                      </label>
                      <Button type="submit" aria-label="Send" disabled={draft.trim().length < 2} loading={reply.isPending} className="shrink-0" leading={<SendHorizontal className="size-[18px]" />}>
                        Send
                      </Button>
                    </form>
                  )}
                  {resolved && <p className="mt-5 border-t border-line pt-4 t-body-s text-ink-2">This request is resolved. Still not right? <Link href="/help/contact" className="tap-target font-bold text-burgundy hover:underline">Raise a new one</Link>.</p>}
                </Card>
              </section>
            </div>

            <aside className="mt-6 lg:mt-0">
              <div className="flex flex-col gap-6 lg:sticky lg:top-[136px]">
                <Card className="p-5 lg:p-6">
                  <p className="t-eyebrow text-ink-3">Progress</p>
                  {isPending || !t ? (
                    <div className="mt-4 space-y-4">
                      {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : (
                    <Timeline className="mt-4" items={t.timeline.map((s) => ({ title: s.title, sub: [s.sub, s.at && s.state === 'done' ? when(s.at) : null].filter(Boolean).join(' · ') || undefined, state: s.state }))} />
                  )}
                </Card>
                {t && (
                  <Card className="px-5 py-3 lg:px-6">
                    <KV label="Reference" value={t.id} />
                    <Divider />
                    <KV label="Raised" value={when(t.createdAt)} />
                    <Divider />
                    <KV label={resolved ? 'Last update' : 'Resolve by'} value={when(resolved ? t.updatedAt : t.resolveBy)} />
                  </Card>
                )}
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
