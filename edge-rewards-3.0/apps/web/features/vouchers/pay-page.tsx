'use client';

import Link from 'next/link';
import { use } from 'react';
import { Clock, Gift, Mail, MessageSquareText, Pencil, ShieldCheck, Zap } from 'lucide-react';
import { parseAsString, useQueryStates } from 'nuqs';
import { isApiError, vouchers } from '@edge/api';
import { fmtDay, fmtINR, nb } from '@edge/core';
import { useApi } from '@/lib/api';
import { useIsDesktop } from '@/lib/media';
import { Button, Card, Divider, EmptyState, ErrorState, PageHeader, Skeleton, Stepper } from '@/components/ui';
import { CheckoutBar, CheckoutPanel, useCheckout } from '@/components/commerce/checkout';
import { BrandThumb, GiftCardArt } from './art';
import { validityLabel } from './brand-page';
import { useBrand } from './use-brand';

export function PayPage({ params }: { params: Promise<{ brand: string }> }) {
  const { brand: id } = use(params);
  const [{ draft: draftId }] = useQueryStates({ draft: parseAsString });
  const q = useApi(vouchers.getDraft, { params: { id: draftId ?? '' } }, { enabled: !!draftId, retry: false });
  const d = q.data;
  const { data: b } = useBrand(id);
  const { data: designs } = useApi(vouchers.listGiftDesigns, undefined, { staleTime: Infinity });
  const gift = d?.gift ?? null;
  const design = gift ? designs?.find((x) => x.id === gift.designId) : undefined;

  const desktop = useIsDesktop();
  const checkout = useCheckout({
    kind: 'voucher',
    title: d ? (gift ? `${d.brand.name} gift for ${gift.recipientName}` : `${d.brand.name} e-voucher`) : 'E-voucher',
    totalPoints: d?.total.points ?? 0,
    prepare: () => d!.id,
  });

  const steps = gift ? ['Amount', 'Gift details', 'Pay'] : ['Amount', 'Pay'];
  const backHref = d ? (gift ? `/vouchers/${id}/gift?amt=${d.inr}&qty=${d.qty}` : `/vouchers/${id}?amt=${d.inr}&qty=${d.qty}`) : `/vouchers/${id}`;

  const header = (
    <PageHeader back={{ href: backHref, label: gift ? 'Gift details' : (d?.brand.name ?? 'Back') }} eyebrow={d ? `${d.brand.name} e-voucher` : 'E-voucher'} lead="Review " accent="and pay" phoneTitle="Review and pay">
      <Stepper className="mt-5 max-w-[520px]" steps={steps} current={steps.length - 1} />
    </PageHeader>
  );

  if (!draftId || (q.error && isApiError(q.error) && (q.error.status === 404 || q.error.status === 410))) {
    return (
      <>
        <PageHeader back={{ href: `/vouchers/${id}`, label: 'Back' }} eyebrow="E-voucher" lead="Pick an " accent="amount" />
        <EmptyState icon={<Clock />} title="This order has expired" body="We hold a voucher order for 30 minutes. Nothing was charged — pick your amount again to continue." action={<Button href={`/vouchers/${id}`}>Pick an amount</Button>} />
      </>
    );
  }
  if (q.error)
    return (
      <>
        {header}
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </>
    );
  if (!d) return <PaySkeleton />;

  const value = d.inr * d.qty;
  const when = gift ? (gift.sendOn ? `on ${fmtDay(gift.sendOn + 'T09:00:00')} at 9:00 AM` : 'right after you pay') : null;

  return (
    <>
      {header}
      <div className="container-edge pb-40 lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
          <div className="space-y-5">
            <Card className="p-5 lg:p-6">
              <div className="flex items-start gap-4">
                <BrandThumb brand={d.brand} width={84} className="max-sm:w-[68px]! max-sm:h-[43px]!" />
                <div className="min-w-0 flex-1 self-center">
                  {/* the name of what you're buying never truncates: brand on its own line, the rest in the sub */}
                  <p className="t-h4 text-ink [overflow-wrap:anywhere]">{nb(d.brand.name)}</p>
                  <p className="t-num t-body-s text-ink-2">
                    E-voucher · {fmtINR(d.inr)} × {d.qty}
                  </p>
                </div>
                <Link href={`/vouchers/${id}?amt=${d.inr}&qty=${d.qty}${gift ? '&for=gift' : ''}`} transitionTypes={['nav-back']} className="tap-target -mr-2 inline-flex shrink-0 items-center gap-1 self-start rounded-md px-2 py-1.5 text-[14px] font-bold text-burgundy hover:bg-blush">
                  <Pencil className="size-3.5" /> Edit
                </Link>
              </div>
              <Divider className="my-4" />
              <ul className="space-y-2.5 t-body-s text-ink-2">
                {gift ? (
                  <li className="flex items-start gap-2.5">
                    {gift.channel === 'email' ? <Mail className="mt-0.5 size-4 shrink-0 text-burgundy" /> : <MessageSquareText className="mt-0.5 size-4 shrink-0 text-burgundy" />}
                    <span className="min-w-0">
                      <span className="block">
                        To <b className="text-ink">{gift.recipientName}</b> by {gift.channel === 'email' ? 'email' : 'SMS'}, {when}
                      </span>
                      <span className="block break-words text-ink-3">{gift.channel === 'sms' ? `+91 ${gift.to}` : gift.to}</span>
                    </span>
                  </li>
                ) : (
                  <li className="flex items-start gap-2.5">
                    <Zap className="mt-0.5 size-4 shrink-0 text-burgundy" /> Codes land in My vouchers the moment you pay.
                  </li>
                )}
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 size-4 shrink-0 text-burgundy" /> Valid {b ? validityLabel(b.validityMonths) : ''} from today{b && !b.partialUse ? ' · use the full value in one bill' : ''}.
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-burgundy" /> E-vouchers can’t be cancelled or refunded once issued.
                </li>
              </ul>
            </Card>

            {gift && (
              <Card className="p-5 lg:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 t-h4 text-ink">
                    <Gift className="size-5 text-burgundy" /> What {gift.recipientName.split(' ')[0]} will get
                  </h2>
                  <Link href={backHref} transitionTypes={['nav-back']} className="tap-target inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-[14px] font-bold text-burgundy hover:bg-blush">
                    <Pencil className="size-3.5" /> Edit
                  </Link>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,320px)_1fr] sm:items-start">
                  {design ? <GiftCardArt theme={design.theme} headline={design.headline} recipient={gift.recipientName.split(' ')[0]} brand={d.brand} amount={d.inr} /> : <Skeleton className="aspect-[1.586] w-full rounded-xl" />}
                  <div className="rounded-lg bg-canvas px-4 py-3.5">
                    <p className="t-body-s text-ink">{gift.message || <span className="text-ink-3">No message</span>}</p>
                    <p className="mt-2 t-caption font-bold text-ink-2">— {gift.fromName}</p>
                  </div>
                </div>
              </Card>
            )}

            {/* phone: pay your way inline (slide sits in the sticky bar). One panel only — it owns the OTP / card sheets. */}
            {!desktop && (
              <Card className="p-5 lg:hidden">
                <CheckoutPanel bare checkout={checkout} verb="Slide to pay" summary={{ label: 'Total', sub: `${fmtINR(value)} voucher value · no fees` }} />
              </Card>
            )}
          </div>

          <aside className="max-lg:hidden">
            <div className="sticky top-[136px] space-y-4">
              <Card className="p-5">
                {desktop ? <CheckoutPanel bare checkout={checkout} verb="Slide to pay" summary={{ label: 'Total', sub: `${fmtINR(value)} voucher value · no fees` }} /> : <Skeleton className="h-64 w-full" />}
              </Card>
            </div>
          </aside>
        </div>
      </div>
      <CheckoutBar checkout={checkout} />
    </>
  );
}

export function PaySkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <Skeleton className="h-60 rounded-lg" />
        <Skeleton className="h-80 rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
