'use client';

import Link from 'next/link';
import { use, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Gift, Hand, SearchX, Send } from 'lucide-react';
import { parseAsString, useQueryStates } from 'nuqs';
import { isApiError, vouchers } from '@edge/api';
import { fmtDate, fmtDay, fmtINR, fmtNum, fmtSplit, fmtTime, nb } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { useWalletAfterHydration } from './use-brand';
import { Badge, burstConfetti, Button, Card, Confetti, Divider, EmptyState, ErrorState, IconTile, KV, ListRow, PageHeader, ScratchCard, Skeleton, SuccessTick, Timeline, toast } from '@/components/ui';
import { BrandThumb, GiftCardArt } from './art';
import { CodeActions, CodePanel, InStoreSheet } from './code-parts';

type Order = vouchers.VoucherOrder;
type Code = vouchers.VoucherCode;

export const statusBadge = (c: Code) =>
  c.source === 'gift_sent'
    ? c.gift?.state === 'scheduled'
      ? { tone: 'brand' as const, label: 'Scheduled' }
      : { tone: 'success' as const, label: 'Gift sent' }
    : c.status === 'active'
      ? { tone: 'brand' as const, label: 'Active' }
      : c.status === 'used'
        ? { tone: 'neutral' as const, label: 'Used' }
        : { tone: 'neutral' as const, label: 'Expired' };

export function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [{ new: isNewParam }] = useQueryStates({ new: parseAsString });
  const isNew = isNewParam === '1';
  const q = useApi(vouchers.getOrder, { params: { id } });
  const o = q.data;
  const [store, setStore] = useState<Code | null>(null);

  if (q.error) {
    const missing = isApiError(q.error) && q.error.status === 404;
    return (
      <>
        <PageHeader back={{ href: '/vouchers/wallet', label: 'My vouchers' }} eyebrow="Gift cards & vouchers" lead="Voucher " accent="order" />
        {missing ? <EmptyState icon={<SearchX />} title="We couldn’t find that order" body="Check My vouchers or My orders for everything you’ve bought." action={<Button href="/vouchers/wallet">Open My vouchers</Button>} /> : <ErrorState error={q.error} onRetry={() => q.refetch()} />}
      </>
    );
  }
  if (!o) return <OrderSkeleton />;

  const gift = o.gift;
  const first = gift?.recipientName.split(' ')[0];
  const title = isNew
    ? gift
      ? gift.state === 'scheduled'
        ? { lead: 'Gift ', accent: 'scheduled' }
        : { lead: 'Gift ', accent: 'sent' }
      : { lead: 'Your voucher is ', accent: 'ready' }
    : { lead: `${o.brand.name} `, accent: gift ? 'gift' : 'e-voucher' };

  const giftCard = gift && (
    <Card className="p-5 lg:p-6">
      <h2 className="flex items-center gap-2 t-h4 text-ink">
        <Gift className="size-5 text-burgundy" /> {gift.state === 'scheduled' ? `${first}’s gift goes out ${fmtDay((gift.sendOn ?? '') + 'T09:00:00')}` : `On its way to ${first}`}
      </h2>
      <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,300px)_1fr] sm:items-start">
        <GiftPreview o={o} />
        <div>
          <Timeline
            items={[
              { title: 'Paid', sub: fmtDate(o.createdAt), state: 'done' },
              gift.state === 'scheduled'
                ? { title: `Scheduled for ${fmtDay((gift.sendOn ?? '') + 'T09:00:00')}`, sub: `9:00 AM by ${gift.channel === 'email' ? 'email' : 'SMS'} to ${gift.to}`, state: 'current' }
                : { title: `Sent to ${gift.to}`, sub: `By ${gift.channel === 'email' ? 'email' : 'SMS'}`, state: 'done' },
              { title: `${first} opens it`, sub: 'We’ll let you know', state: gift.state === 'opened' ? 'done' : gift.state === 'sent' ? 'current' : 'todo' },
            ]}
          />
          {gift.state !== 'scheduled' && <ResendButton id={o.id} />}
        </div>
      </div>
    </Card>
  );
  const codes = (
    <div>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 className="t-h3 text-ink">{gift ? `${first}’s voucher${o.qty > 1 ? 's' : ''}` : o.qty > 1 ? `Your ${o.qty} vouchers` : 'Your voucher'}</h2>
        {gift && <p className="t-caption text-ink-3">Your copy, in case they need it</p>}
      </div>
      <div className="space-y-4">
        {o.codes.map((c, i) => (
          <CodeCard key={c.id} code={c} index={i} count={o.codes.length} onShowStore={() => setStore(c)} />
        ))}
      </div>
    </div>
  );

  return (
    <>
      {isNew && <Confetti />}
      <PageHeader
        back={{ href: isNew ? '/vouchers' : '/vouchers/wallet', label: isNew ? 'Vouchers' : 'My vouchers' }}
        eyebrow={`${o.brand.name} e-voucher`}
        lead={title.lead}
        accent={title.accent}
        phoneTitle={isNew ? `${title.lead}${title.accent}` : `${o.brand.name} order`}
        sub={`Order ${o.id.replace('vo_', '')} · ${fmtDate(o.createdAt)}, ${fmtTime(o.createdAt)}`}
      />

      <div className="container-edge pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
          <div className="space-y-5">
            {isNew && <SuccessHero o={o} />}
            {isNew ? (
              <>
                {codes}
                {giftCard}
              </>
            ) : (
              <>
                {giftCard}
                {codes}
              </>
            )}
          </div>

          <aside className="mt-5 space-y-4 lg:mt-0">
            <div className="space-y-4 lg:sticky lg:top-[136px]">
              <Card className="p-5">
                <p className="t-eyebrow text-ink-3">Order summary</p>
                <div className="mt-3 flex items-start gap-3">
                  <BrandThumb brand={o.brand} width={64} />
                  {/* brand name never truncates: own line, wraps if needed */}
                  <div className="min-w-0 flex-1 self-center">
                    <p className="t-body font-bold text-ink [overflow-wrap:anywhere]">{nb(o.brand.name)}</p>
                    <p className="t-num t-body-s text-ink-2">
                      E-voucher · {fmtINR(o.inr)} × {o.qty}
                    </p>
                  </div>
                  <Badge tone={o.status.tone === 'success' ? 'success' : 'brand'} className="ml-auto self-start">
                    {o.status.label}
                  </Badge>
                </div>
                <Divider className="my-4" />
                <KV label="Voucher value" value={fmtINR(o.inr * o.qty)} />
                {o.paid.points > 0 && o.paid.inr > 0 && (
                  <>
                    <KV label="Points" value={`${fmtNum(o.paid.points)} pts`} />
                    <KV label="Card" value={fmtINR(o.paid.inr)} />
                  </>
                )}
                <KV label="Paid" value={fmtSplit(o.paid.points, o.paid.inr)} strong />
                <p className="mt-3 t-caption text-ink-3">Order ID {o.id.replace('vo_', '')}</p>
              </Card>
              <Card className="divide-y divide-line overflow-hidden">
                <ListRow href="/vouchers/wallet" leading={<IconTile name="gift" />} title="My vouchers" sub="Every code, ready to use" chevron />
                <ListRow href={`/vouchers/${o.brand.id}?for=gift`} leading={<IconTile name="sparkles" tone="lavender" />} title="Send a gift card" sub={`${o.brand.name} or any other brand`} chevron />
                <ListRow href="/orders" leading={<IconTile name="receipt" tone="lavender" />} title="My orders" sub="Everything you’ve bought" chevron />
              </Card>
            </div>
          </aside>
        </div>
      </div>
      <InStoreSheet code={store} open={!!store} onOpenChange={(v) => !v && setStore(null)} />
    </>
  );
}

function SuccessHero({ o }: { o: Order }) {
  const { data: w } = useWalletAfterHydration();
  const paid = [o.paid.points > 0 ? `${fmtNum(o.paid.points)} pts` : '', o.paid.inr > 0 ? `${fmtINR(o.paid.inr)} on card` : ''].filter(Boolean).join(' + ');
  const first = o.gift?.recipientName.split(' ')[0];
  return (
    <Card className="flex items-center gap-4 p-5 lg:gap-6 lg:p-6">
      <SuccessTick size={80} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="t-h3 text-ink">
          Paid <span className="t-num">{paid}</span>
        </p>
        <p className="mt-1 t-body-s text-ink-2">
          {w ? <span className="t-num lg:hidden">{fmtNum(w.points)} pts left · </span> : null}
          {o.gift
            ? `${first} gets it by ${o.gift.channel === 'email' ? 'email' : 'SMS'}${o.gift.state === 'scheduled' && o.gift.sendOn ? ` on ${fmtDay(o.gift.sendOn + 'T09:00:00')}, 9:00 AM` : ' now'}.`
            : 'Scratch your card below to see the code.'}{' '}
          We’ve emailed you the receipt.
        </p>
      </div>
      <div className="hidden shrink-0 self-stretch border-l border-line pl-6 lg:flex lg:flex-col lg:justify-center">
        <p className="t-eyebrow text-ink-3">Balance now</p>
        {w ? (
          <p className="mt-1 inline-flex items-baseline gap-1 text-ink">
            <span className="t-stat">{fmtNum(w.points)}</span>
            <span className="text-[13px] font-semibold text-ink-3">pts</span>
          </p>
        ) : (
          <Skeleton className="mt-2 h-7 w-28" />
        )}
        <Link href="/vouchers/wallet" transitionTypes={['nav-forward']} className="tap-target mt-1 inline-flex items-center gap-1 text-[14px] font-bold text-burgundy hover:underline">
          My vouchers <ArrowRight className="size-4" />
        </Link>
      </div>
    </Card>
  );
}

function GiftPreview({ o }: { o: Order }) {
  const { data: designs } = useApi(vouchers.listGiftDesigns, undefined, { staleTime: Infinity });
  const gift = o.gift!;
  const d = designs?.find((x) => x.id === gift.designId);
  return (
    <div className="space-y-3">
      {d ? <GiftCardArt theme={d.theme} headline={d.headline} recipient={gift.recipientName.split(' ')[0]} brand={o.brand} amount={o.inr} /> : <Skeleton className="aspect-[1.586] w-full rounded-xl" />}
      {gift.message && (
        <div className="rounded-lg bg-canvas px-4 py-3">
          <p className="t-body-s text-ink">{gift.message}</p>
          <p className="mt-1.5 t-caption font-bold text-ink-2">— {gift.fromName}</p>
        </div>
      )}
    </div>
  );
}

function ResendButton({ id }: { id: string }) {
  const resend = useApiMutation(vouchers.resendGift, { onSuccess: (r) => toast.success(`Sent again to ${r.sentTo}`), onError: (e) => toast.error(e.message) });
  return (
    <Button size="md" variant="secondary" className="mt-5" leading={<Send className="size-4" />} loading={resend.isPending} onClick={() => resend.mutate({ params: { id } })}>
      Resend gift
    </Button>
  );
}

/** One e-voucher. Under scratch foil until revealed once; then code + PIN + actions. */
export function CodeCard({ code: c, index, count, onShowStore }: { code: Code; index: number; count: number; onShowStore: () => void }) {
  const [revealed, setRevealed] = useState(c.revealed);
  const celebrated = useRef(false);
  const reveal = useApiMutation(vouchers.revealCode, { invalidates: [vouchers.listWallet, vouchers.getCode] });
  const badge = statusBadge(c);
  const onReveal = () => {
    setRevealed(true);
    reveal.mutate({ params: { id: c.id } });
    if (!celebrated.current) {
      celebrated.current = true;
      burstConfetti();
    }
  };
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start gap-3 border-b border-line px-5 py-3.5">
        <BrandThumb brand={c.brand} width={56} />
        <div className="min-w-0 flex-1 self-center">
          <p className="t-body font-bold text-ink [overflow-wrap:anywhere]">
            {fmtINR(c.inr)} {nb(c.brand.name)}
          </p>
          <p className="t-caption text-ink-3">{count > 1 ? `Voucher ${index + 1} of ${count} · ` : ''}Valid till {fmtDate(c.expiresOn)}</p>
        </div>
        <Badge tone={badge.tone} className="self-start">
          {badge.label}
        </Badge>
      </div>
      {revealed ? (
        <motion.div initial={c.revealed ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
          <CodePanel code={c} />
        </motion.div>
      ) : (
        <ScratchCard className="rounded-none" onReveal={onReveal} hint="Scratch to reveal your code">
          <CodePanel code={c} />
        </ScratchCard>
      )}
      {revealed ? (
        <motion.div initial={c.revealed ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3.5">
          <CodeActions code={c} onShowStore={onShowStore} className="max-sm:w-full" />
          <Link href={`/vouchers/wallet/${c.id}`} transitionTypes={['nav-forward']} className="tap-target ml-auto inline-flex items-center gap-1 text-[14px] font-bold text-burgundy max-sm:hidden">
            Open in My vouchers <ArrowRight className="size-4" />
          </Link>
        </motion.div>
      ) : (
        <p className="flex items-center gap-2 border-t border-line px-5 py-3.5 t-body-s text-ink-2">
          <Hand className="size-4 shrink-0 text-burgundy" /> Scratch the card, or tap Reveal, to see your code.
        </p>
      )}
    </Card>
  );
}

export function OrderSkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="mt-3 h-5 w-56" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-72 rounded-lg" />
        <Skeleton className="h-60 rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}

