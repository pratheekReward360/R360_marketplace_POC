'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RadioGroup as RRadio } from 'radix-ui';
import { AlertCircle, Check, Clock, HelpCircle, MessageSquareText, ShieldCheck } from 'lucide-react';
import { help, isApiError, orders, type OrderSummary } from '@edge/api';
import { nb } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, ErrorState, PageHeader, RadioCards, Segmented, Skeleton, TextArea, toast } from '@/components/ui';
import { Thumb, nbh } from '@/features/points/visuals';
import { statusTone } from '@/features/orders/orders-page';

const NONE = '__none__';

export function ContactPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const pre = sp.get('order');
  const list = useApi(orders.listOrders, { query: { limit: 30 } });
  const [orderId, setOrderId] = useState<string | null>(pre);
  const [showAll, setShowAll] = useState(false);
  const [issue, setIssue] = useState<help.IssueType | null>(null);
  const [message, setMessage] = useState('');
  const [contactBy, setContactBy] = useState<'phone' | 'email'>('phone');
  const [errors, setErrors] = useState<{ order?: string; issue?: string; message?: string }>({});
  const [dup, setDup] = useState<string | null>(null);

  const items = list.data?.items ?? [];
  const selected = items.find((o) => o.id === orderId) ?? null;
  const kind = orderId && orderId !== NONE ? selected?.kind : undefined;
  const issues = useApi(help.issueTypes, { query: kind ? { kind } : {} }, { enabled: !!orderId && (orderId === NONE || !!selected) });

  // Preselected order not in the recent list (e.g. from an older txn) → keep it visible at the top.
  const visible = showAll ? items : items.slice(0, 5);
  const shown = selected && !visible.includes(selected) ? [selected, ...visible] : visible;

  const create = useApiMutation(help.createTicket, {
    invalidates: [help.listTickets],
    onSuccess: (t) => router.push(`/help/requests/${t.id}?new=1`, { transitionTypes: ['nav-up'] } as never),
    onError: (e) => {
      if (isApiError(e) && e.code === 'duplicate') {
        setDup((e.details as { id?: string } | undefined)?.id ?? null);
        if (window.innerWidth < 1024) setTimeout(() => document.getElementById('dup-phone')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      }
      else toast.error(e.message);
    },
  });

  const submit = () => {
    const errs: typeof errors = {};
    if (!orderId) errs.order = 'Pick the order this is about, or “Something else”.';
    // A locked step (no order yet) shows only its own hint, never a second error.
    if (orderId && !issue) errs.issue = 'Pick what went wrong.';
    if (message.trim().length < 20) errs.message = 'Tell us a little more (at least 20 characters).';
    setErrors(errs);
    setDup(null);
    if (Object.keys(errs).length) {
      document.getElementById(errs.order ? 'step-order' : errs.issue ? 'step-issue' : 'step-message')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    create.mutate({ body: { ...(orderId && orderId !== NONE ? { orderId } : {}), issue: issue!, message: message.trim(), contactBy } });
  };

  const issueLabel = issues.data?.find((x) => x.id === issue)?.label;

  return (
    <>
      <PageHeader back={{ href: '/help', label: 'Help centre' }} eyebrow="Help centre" lead="Raise a " accent="request" sub="Three quick steps. A person from EDGE REWARDS care picks it up." phoneTitle="Raise a request" />
      <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-8">
            {/* 1. Order */}
            <Step n={1} id="step-order" title="What is it about?" error={errors.order}>
              {list.error ? (
                <ErrorState error={list.error} onRetry={list.refetch} className="py-6" />
              ) : list.isPending ? (
                <Card className="divide-y divide-line overflow-hidden">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3">
                      <Skeleton className="size-5 rounded-full" />
                      <Skeleton className="size-10 rounded-[22%]" />
                      <Skeleton className="h-4 flex-1" />
                    </div>
                  ))}
                </Card>
              ) : (
                <>
                  <RadioList
                    label="Order"
                    value={orderId ?? ''}
                    onChange={(v) => {
                      setOrderId(v);
                      setIssue(null);
                      setErrors((e) => ({ ...e, order: undefined }));
                    }}
                    options={[
                      ...shown.map((o) => ({ value: o.id, label: <OrderLabel o={o} />, aside: <Badge tone={statusTone(o.status)}>{o.status.label}</Badge> })),
                      { value: NONE, label: <NoneLabel /> },
                    ]}
                  />
                  {items.length > 5 && (
                    <button type="button" onClick={() => setShowAll((s) => !s)} className="tap-target mt-3 t-body-s font-bold text-burgundy hover:underline">
                      {showAll ? 'Show fewer' : `Show all ${items.length} orders`}
                    </button>
                  )}
                </>
              )}
            </Step>

            {/* 2. Issue */}
            <Step n={2} id="step-issue" title="What went wrong?" error={errors.issue} disabled={!orderId}>
              {!orderId ? (
                <p className="t-body-s text-ink-3">Pick an order first.</p>
              ) : issues.isPending ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-[72px] rounded-lg" />
                  ))}
                </div>
              ) : (
                <RadioCards
                  cols={2}
                  className="sm:[&>*:last-child:nth-child(odd)]:col-span-2"
                  value={issue ?? ''}
                  onChange={(v) => (setIssue(v as help.IssueType), setErrors((e) => ({ ...e, issue: undefined })))}
                  options={(issues.data ?? []).map((x) => ({ value: x.id, label: x.label, sub: x.hint }))}
                />
              )}
            </Step>

            {/* 3. Message */}
            <Step n={3} id="step-message" title="Tell us more" error={undefined}>
              <TextArea
                label="What happened?"
                placeholder="For example: the lid was cracked when it arrived, the box was dented."
                value={message}
                maxLength={1000}
                onChange={(e) => (setMessage(e.target.value), setErrors((x) => ({ ...x, message: undefined })))}
                error={errors.message}
                hint={`${message.trim().length}/1000 · at least 20 characters`}
              />
              <div className="mt-5">
                <p className="mb-1.5 t-body-s font-semibold text-ink-2">If we need you, reach me by</p>
                <Segmented
                  options={[
                    { value: 'phone', label: 'Phone call' },
                    { value: 'email', label: 'Email' },
                  ]}
                  value={contactBy}
                  onChange={setContactBy}
                />
              </div>
            </Step>

            <div className="lg:hidden" id="dup-phone">
              <DupNotice id={dup} />
            </div>
          </div>

          {/* Summary rail (web) */}
          <aside className="hidden lg:block">
            <div className="sticky top-[136px]">
              <Card className="p-6">
                <p className="t-eyebrow text-ink-3">Your request</p>
                <dl className="mt-4 space-y-3">
                  <SummaryRow done={!!orderId} label="About" value={orderId === NONE ? 'Something else' : selected?.title} />
                  <SummaryRow done={!!issue} label="Issue" value={issueLabel} />
                  <SummaryRow done={message.trim().length >= 20} label="Details" value={message.trim() ? `${message.trim().slice(0, 60)}${message.trim().length > 60 ? '…' : ''}` : undefined} />
                </dl>
                <div className="mt-6">
                  <DupNotice id={dup} />
                </div>
                <Button size="lg" full className={dup ? 'mt-3' : ''} loading={create.isPending} onClick={submit}>
                  Submit request
                </Button>
                <ul className="mt-5 space-y-2 t-caption text-ink-2">
                  <li className="flex items-center gap-2">
                    <Clock className="size-4 text-ink-3" /> A person replies within 24 hours
                  </li>
                  <li className="flex items-center gap-2">
                    <MessageSquareText className="size-4 text-ink-3" /> Updates here, by SMS and by email
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-ink-3" /> We never ask for your OTP or card PIN
                  </li>
                </ul>
              </Card>
            </div>
          </aside>
        </div>
      </div>

      {/* Phone action bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <Button size="lg" full loading={create.isPending} onClick={submit}>
          Submit request
        </Button>
      </div>
    </>
  );
}

function NoneLabel() {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-[22%] bg-blush text-burgundy">
        <HelpCircle className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate t-body-s font-bold text-ink">Something else</span>
        <span className="block truncate t-caption font-normal text-ink-3">Account, points or a general question</span>
      </span>
    </span>
  );
}

function OrderLabel({ o }: { o: OrderSummary }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      {o.image ? <Thumb src={o.image} alt="" size={40} /> : <span className="size-10 shrink-0 rounded-[22%] bg-blush" />}
      <span className="min-w-0">
        <span className="line-clamp-2 t-body-s font-bold text-ink">{nb(nbh(o.title))}</span>
        <span className="block truncate t-caption font-normal text-ink-3">{new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
      </span>
    </span>
  );
}

function Step({ n, id, title, error, disabled, children }: { n: number; id: string; title: string; error?: string; disabled?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} className={cn('scroll-mt-[150px] transition-opacity', disabled && 'opacity-60')}>
      <div className="mb-3 flex items-center gap-3">
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-full t-body-s font-bold text-white', error ? 'bg-danger' : 'bg-burgundy')}>{n}</span>
        <h2 className="t-h3 text-ink">{title}</h2>
      </div>
      {/* The error sits right under the step title, so it is on screen when we scroll to the step. */}
      {error && (
        <p className="-mt-1 mb-3 flex items-center gap-2 t-body-s font-semibold text-danger" role="alert">
          <AlertCircle className="size-4 shrink-0" /> {error}
        </p>
      )}
      {children}
    </section>
  );
}

function SummaryRow({ done, label, value }: { done: boolean; label: string; value?: string }) {
  return (
    <div className="flex gap-3">
      <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full', done ? 'bg-burgundy text-white' : 'ring-1 ring-inset ring-line-strong')}>{done && <Check className="size-3" strokeWidth={3} />}</span>
      <div className="min-w-0">
        <dt className="t-caption text-ink-3">{label}</dt>
        <dd className={cn('t-body-s', value ? 'font-semibold text-ink' : 'text-ink-3')}>{value ?? 'Not yet'}</dd>
      </div>
    </div>
  );
}

function DupNotice({ id }: { id: string | null }) {
  return (
    <AnimatePresence>
      {id && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-lg border border-warning/25 bg-warning-soft p-4" role="alert">
          <p className="t-body-s font-bold text-ink">You already have an open request for this</p>
          <p className="mt-0.5 t-body-s text-ink-2">Add anything new as a message there, so it all stays in one place.</p>
          <Button href={`/help/requests/${id}`} variant="secondary" className="mt-3 bg-white">
            View open request
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * One card of radio rows with hairlines (the order picker): half the height of a stack of radio cards.
 * Selected row uses the one selected style (blush wash + burgundy ring).
 */
function RadioList({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: React.ReactNode; aside?: React.ReactNode }[] }) {
  return (
    <RRadio.Root aria-label={label} value={value} onValueChange={onChange} className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-card">
      {options.map((o) => (
        <RRadio.Item
          key={o.value}
          value={o.value}
          className="group flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas/60 data-[state=checked]:bg-blush/50 data-[state=checked]:ring-2 data-[state=checked]:ring-inset data-[state=checked]:ring-burgundy lg:px-5"
        >
          <span className="grid size-5 shrink-0 place-items-center rounded-full ring-2 ring-inset ring-line-strong group-data-[state=checked]:ring-burgundy">
            <RRadio.Indicator className="size-2.5 rounded-full bg-burgundy" />
          </span>
          <span className="min-w-0 flex-1">{o.label}</span>
          {o.aside && <span className="shrink-0">{o.aside}</span>}
        </RRadio.Item>
      ))}
    </RRadio.Root>
  );
}
