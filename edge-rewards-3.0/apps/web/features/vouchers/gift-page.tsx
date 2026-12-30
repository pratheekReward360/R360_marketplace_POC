'use client';

import { useRouter } from 'next/navigation';
import { use, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CalendarDays, Mail, MessageSquareText, Send } from 'lucide-react';
import { parseAsInteger, useQueryStates } from 'nuqs';
import { account, vouchers } from '@edge/api';
import { fmtINR, fmtNum, isoDay } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, ChipRow, PageHeader, RadioCards, Segmented, Skeleton, Stepper, TextArea, TextField, toast } from '@/components/ui';
import { GiftCardArt, PtsTotal } from './art';
import { DateChooser } from './date-chooser';
import { clampQty, pickAmount, useBrand, useWalletAfterHydration } from './use-brand';

type Design = vouchers.GiftDesign;

interface Form {
  recipientName: string;
  channel: 'email' | 'sms';
  to: string;
  message: string;
  fromName: string;
  designId: string;
  when: 'now' | 'later';
  sendOn: string;
}

const EMPTY: Form = { recipientName: '', channel: 'email', to: '', message: '', fromName: '', designId: 'celebrate', when: 'now', sendOn: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const QUICK: { label: string; text: string; design: string }[] = [
  { label: 'Happy birthday', text: 'Happy birthday! Treat yourself.', design: 'birthday' },
  { label: 'Thank you', text: 'Thank you for everything.', design: 'thanks' },
  { label: 'Congratulations', text: 'Congratulations! So proud of you.', design: 'celebrate' },
  { label: 'Happy Diwali', text: 'Happy Diwali to you and your family.', design: 'festive' },
];

const storeKey = (id: string) => `edge.vouchers.gift.${id}`;

function validate(f: Form, dates: { min: string; max: string } | null) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.recipientName.trim().length < 2) e.recipientName = 'Enter their name';
  if (f.channel === 'email' && !EMAIL.test(f.to.trim())) e.to = 'Enter a valid email, like riya@gmail.com';
  if (f.channel === 'sms' && !/^[6-9]\d{9}$/.test(f.to.replace(/\D/g, '').slice(-10))) e.to = 'Enter a 10-digit mobile number';
  if (!f.fromName.trim()) e.fromName = 'Add your name so they know who it’s from';
  if (f.when === 'later' && (!f.sendOn || (dates && (f.sendOn < dates.min || f.sendOn > dates.max)))) e.sendOn = 'Pick a date between tomorrow and 90 days from now';
  return e;
}

export function GiftPage({ params }: { params: Promise<{ brand: string }> }) {
  const { brand: id } = use(params);
  const router = useRouter();
  const [sp] = useQueryStates({ amt: parseAsInteger, qty: parseAsInteger.withDefault(1) });
  const { data: b, head } = useBrand(id);
  const amount = pickAmount(b, sp.amt);
  const qty = clampQty(sp.qty);
  const total = (amount ?? 0) * qty * 5;
  const { data: designs } = useApi(vouchers.listGiftDesigns, undefined, { staleTime: Infinity });
  const { data: me } = useApi(account.me);
  const { data: w } = useWalletAfterHydration();
  const dates = useClientValue(() => {
    const d = new Date();
    const min = new Date(d);
    min.setDate(d.getDate() + 1);
    const max = new Date(d);
    max.setDate(d.getDate() + 90);
    return { min: isoDay(min), max: isoDay(max) };
  });

  const [f, setF] = useState<Form>(EMPTY);
  const [touchedDesign, setTouchedDesign] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const loaded = useRef(false);

  // Restore what they typed (e.g. coming back from the pay step), then keep it for this tab only.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storeKey(id));
      if (raw) {
        setF({ ...EMPTY, ...JSON.parse(raw) });
        setTouchedDesign(true);
      }
    } catch {}
    loaded.current = true;
  }, [id]);
  useEffect(() => {
    if (!loaded.current || f === EMPTY) return;
    try {
      sessionStorage.setItem(storeKey(id), JSON.stringify(f));
    } catch {}
  }, [f, id]);
  useEffect(() => {
    if (me && !f.fromName) setF((x) => (x.fromName ? x : { ...x, fromName: me.firstName }));
  }, [me, f.fromName]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const design: Design | undefined = designs?.find((d) => d.id === f.designId) ?? designs?.[0];
  const draft = useApiMutation(vouchers.createDraft, { onError: (e) => toast.error(e.message) });

  const submit = async () => {
    const e = validate(f, dates);
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      document.getElementById(`gift-${first}`)?.focus();
      return;
    }
    if (!b || !amount) return;
    const d = await draft
      .mutateAsync({
        body: {
          brandId: b.id,
          inr: amount,
          qty,
          gift: {
            recipientName: f.recipientName.trim(),
            channel: f.channel,
            to: f.channel === 'sms' ? f.to.replace(/\D/g, '').slice(-10) : f.to.trim(),
            message: f.message.trim(),
            fromName: f.fromName.trim(),
            designId: f.designId,
            sendOn: f.when === 'later' ? f.sendOn : null,
          },
        },
      })
      .catch(() => null);
    if (d) router.push(`/vouchers/${b.id}/pay?draft=${d.id}`, { transitionTypes: ['nav-forward'] } as never);
  };

  const backHref = `/vouchers/${id}?amt=${amount ?? ''}&qty=${qty}&for=gift`;
  const firstName = f.recipientName.trim().split(/\s+/)[0] ?? '';

  const preview = head && design && (
    <div className="space-y-3">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={design.id} initial={{ opacity: 0, scale: 0.97, rotate: -1.5 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
          <GiftCardArt theme={design.theme} headline={design.headline} recipient={firstName || undefined} brand={head} amount={amount} />
        </motion.div>
      </AnimatePresence>
      <div className="rounded-lg bg-white px-4 py-3.5 ring-1 ring-inset ring-line">
        <p className={cn('t-body-s', f.message.trim() ? 'text-ink' : 'text-ink-3')}>{f.message.trim() || 'Your message will appear here.'}</p>
        <p className="mt-2 t-caption font-bold text-ink-2">— {f.fromName.trim() || 'You'}</p>
      </div>
    </div>
  );

  return (
    <>
      <PageHeader back={{ href: backHref, label: head?.name ?? 'Back' }} eyebrow={head ? `${head.name} e-voucher${amount ? ` · ${fmtINR(amount)} × ${qty}` : ''}` : 'Gift card'} lead="Make it " accent="personal" phoneTitle="Gift details">
        <Stepper className="mt-5 max-w-[520px]" steps={['Amount', 'Gift details', 'Pay']} current={1} />
      </PageHeader>

      <div className="container-edge pb-36 lg:pb-16">
        <div className="md:grid md:grid-cols-[minmax(0,1fr)_300px] md:gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-10">
          {/* phone: preview first */}
          <div className="mb-6 md:hidden">{preview ?? <Skeleton className="aspect-[1.586] w-full rounded-xl" />}</div>

          <div className="space-y-5">
            <Card className="p-5 lg:p-6">
              <h2 className="t-h4 text-ink">Who’s it for?</h2>
              <div className="mt-4 grid gap-4">
                <TextField id="gift-recipientName" label="Their name" placeholder="Riya Kapoor" autoComplete="off" maxLength={40} value={f.recipientName} onChange={(e) => set('recipientName', e.target.value)} error={errors.recipientName} />
                <div>
                  <p className="mb-1.5 t-body-s font-semibold text-ink-2">Send it by</p>
                  <Segmented
                    value={f.channel}
                    onChange={(v) => {
                      set('channel', v);
                      set('to', '');
                    }}
                    options={[
                      { value: 'email', label: <span className="inline-flex items-center gap-1.5"><Mail className="size-4" /> Email</span> },
                      { value: 'sms', label: <span className="inline-flex items-center gap-1.5"><MessageSquareText className="size-4" /> SMS</span> },
                    ]}
                  />
                </div>
                {f.channel === 'email' ? (
                  <TextField id="gift-to" key="email" label="Their email" type="email" inputMode="email" autoComplete="off" placeholder="riya@gmail.com" value={f.to} onChange={(e) => set('to', e.target.value)} error={errors.to} />
                ) : (
                  <TextField
                    id="gift-to"
                    key="sms"
                    label="Their mobile number"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="98765 43210"
                    maxLength={11}
                    leading={<span className="t-body font-semibold text-ink-2">+91</span>}
                    value={f.to}
                    onChange={(e) => set('to', e.target.value.replace(/[^\d ]/g, ''))}
                    error={errors.to}
                    hint="We’ll send an SMS with a link to the gift card."
                  />
                )}
              </div>
            </Card>

            <Card className="p-5 lg:p-6">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="t-h4 text-ink">Add a message</h2>
                <span className="t-num t-caption text-ink-3">{f.message.length}/200</span>
              </div>
              <ChipRow className="-mx-5 mt-3 px-5 lg:mx-0 lg:px-0">
                {QUICK.map((q) => (
                  <Chip
                    key={q.text}
                    selected={f.message === q.text}
                    onClick={() => {
                      set('message', q.text);
                      if (!touchedDesign) set('designId', q.design);
                    }}
                  >
                    {q.label}
                  </Chip>
                ))}
              </ChipRow>
              <TextArea id="gift-message" aria-label="Message" className="mt-3" maxLength={200} rows={3} placeholder="Write something from you…" value={f.message} onChange={(e) => set('message', e.target.value)} />
              <TextField id="gift-fromName" className="mt-4" label="From" maxLength={40} value={f.fromName} onChange={(e) => set('fromName', e.target.value)} error={errors.fromName} />
            </Card>

            <Card className="p-5 lg:p-6">
              <h2 className="t-h4 text-ink">Pick a design</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Card design">
                {(designs ?? []).map((d) => {
                  const on = d.id === f.designId;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        set('designId', d.id);
                        setTouchedDesign(true);
                      }}
                      className="group text-left"
                    >
                      <span className={cn('block rounded-[14px] p-1.5 transition', on ? 'bg-blush/50 ring-2 ring-inset ring-burgundy' : 'ring-1 ring-inset ring-transparent group-hover:ring-line-strong')}>
                        {head ? <GiftCardArt bare theme={d.theme} headline={d.headline} brand={head} className="shadow-card" /> : <Skeleton className="aspect-[1.586] w-full" />}
                      </span>
                      <span className={cn('mt-1.5 block text-center t-body-s font-semibold', on ? 'text-burgundy' : 'text-ink-2')}>{d.name}</span>
                    </button>
                  );
                })}
                {!designs && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[1.586] w-full rounded-[14px]" />)}
              </div>
            </Card>

            <Card className="p-5 lg:p-6">
              <h2 className="mb-4 t-h4 text-ink">When should it arrive?</h2>
              <RadioCards
                cols={2}
                value={f.when}
                onChange={(v) => {
                  set('when', v);
                  // Schedule starts with Tomorrow picked, so the arrival line shows straight away.
                  if (v === 'later' && !f.sendOn && dates) set('sendOn', dates.min);
                }}
                options={[
                  { value: 'now', label: <span className="inline-flex items-center gap-1.5"><Send className="size-4 text-burgundy" /> Send now</span>, sub: 'Within a minute of paying' },
                  { value: 'later', label: <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4 text-burgundy" /> Schedule</span>, sub: 'On a date you pick, at 9:00 AM' },
                ]}
              />
              {f.when === 'later' && dates && (
                <motion.div id="gift-sendOn" tabIndex={-1} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 outline-none">
                  <DateChooser value={f.sendOn} onChange={(v) => set('sendOn', v)} min={dates.min} max={dates.max} error={errors.sendOn} />
                </motion.div>
              )}
            </Card>
          </div>

          <aside className="max-md:hidden">
            <div className="sticky top-[72px] space-y-4 lg:top-[136px]">
              <p className="t-eyebrow text-ink-3">Preview</p>
              {preview ?? <Skeleton className="aspect-[1.586] w-full rounded-xl" />}
              <Card className="p-5 max-lg:hidden">
                <div className="flex items-center justify-between">
                  <span className="t-body-s text-ink-2">Total</span>
                  <PtsTotal value={total} />
                </div>
                {w && total > w.points && <p className="mt-1 text-right t-caption text-warning">{fmtNum(total - w.points)} pts short · pay the rest by card</p>}
                <Button full size="lg" className="mt-4" onClick={submit} loading={draft.isPending} disabled={!b || !amount} trailing={<ArrowRight className="size-5" />}>
                  Continue to pay
                </Button>
              </Card>
            </div>
          </aside>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <PtsTotal value={total} />
            <p className="truncate t-caption text-ink-3">{amount ? `${fmtINR(amount)} × ${qty} · gift` : ' '}</p>
          </div>
          <Button size="lg" onClick={submit} loading={draft.isPending} disabled={!b || !amount} trailing={<ArrowRight className="size-5" />}>
            Continue
          </Button>
        </div>
      </div>
    </>
  );
}

export function GiftSkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-72" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_420px]">
        <div className="space-y-5">
          <Skeleton className="h-64 rounded-lg" />
          <Skeleton className="h-56 rounded-lg" />
        </div>
        <Skeleton className="aspect-[1.586] w-full rounded-xl max-lg:hidden" />
      </div>
    </div>
  );
}
