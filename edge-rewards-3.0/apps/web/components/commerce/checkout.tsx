'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { account, call, isApiError, notifications, orders, payments, trips, wallet, type PaymentIntent, type PaymentPurposeKind } from '@edge/api';
import { defaultShare, fmtINR, fmtNum, fmtSplit, pointsToInr, splitPay } from '@edge/core';
import { useApi, useInvalidate, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Coin, OtpInput, RadioCards, Sheet, SlideToConfirm, TextField, toast } from '@/components/ui';
import { PayYourWay } from './pay-your-way';

// Demo hints (which OTP/CVV fail) only when explicitly asked for — any 6 digits work except 000000.
const DEMO = process.env.NEXT_PUBLIC_SHOW_DEMO_HINTS === '1';

/**
 * The one checkout for every journey.
 *
 *   const checkout = useCheckout({
 *     kind: 'voucher', title: 'Flipkart e-voucher', totalPoints: 25000,
 *     prepare: async () => (await createDraft.mutateAsync({ body })).draftId,   // domain draft id
 *   })
 *   <CheckoutPanel checkout={checkout} />     // pay-your-way + slide to pay (web aside / phone inline)
 *   <CheckoutBar checkout={checkout} />       // phone: sticky slide-to-pay above the tab bar
 *
 * Handles points/card split, OTP (≥50,000 pts), card CVV + bank OTP, errors, and navigates to the result.
 */
export function useCheckout({ kind, title, totalPoints, prepare, initialShare, defaultCardId = 'card_burgundy' }: { kind: PaymentPurposeKind; title: string; totalPoints: number; prepare: () => Promise<string> | string; initialShare?: number; /** Card preselected for the rupee part */ defaultCardId?: string }) {
  const router = useRouter();
  const invalidate = useInvalidate();
  const { data: w } = useWallet();
  const balance = w?.points ?? 0;
  const [share, setShare] = useState<number | null>(initialShare ?? null);
  const effectiveShare = share ?? defaultShare(totalPoints, balance);
  const split = useMemo(() => splitPay(totalPoints, balance, effectiveShare), [totalPoints, balance, effectiveShare]);
  const [busy, setBusy] = useState(false);
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [sheet, setSheet] = useState<'otp' | 'card' | null>(null);
  // A page may render several panels/bars (web rail + phone inline + phone bar). Exactly one — the first
  // visible one — hosts the OTP/card sheets, so a sheet never opens twice.
  const hosts = useRef(new Map<string, HTMLElement>());
  const [host, setHost] = useState<string | null>(null);
  const registerHost = (id: string, el: HTMLElement | null) => {
    if (el) hosts.current.set(id, el);
    else hosts.current.delete(id);
  };
  const pickHost = () => {
    const all = [...hosts.current.entries()];
    return (all.find(([, el]) => el.getClientRects().length > 0) ?? all[0])?.[0] ?? null;
  };

  const finish = async (i: PaymentIntent) => {
    if (i.status === 'succeeded' && i.result) {
      setSheet(null);
      window.scrollTo({ top: 0 });
      router.push(i.result.href, { scroll: true, transitionTypes: ['nav-up'] } as never);
      // Refresh after leaving, so the paying page never shows the post-payment balance mid-transition.
      setTimeout(() => void invalidate(wallet.getWallet, wallet.history, orders.listOrders, notifications.listNotifications, trips.listTrips), 50);
      return;
    }
    if (i.status === 'failed') {
      setSheet(null);
      toast.error(i.failure?.message ?? 'Payment failed. Nothing was charged.');
      setBusy(false);
      return;
    }
    setIntent(i);
    setHost(pickHost());
    setSheet(i.status === 'requires_card_auth' ? 'card' : 'otp');
  };

  const pay = async (cardId?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const refId = await prepare();
      const i = await call(payments.createIntent, {
        body: { purpose: { kind, refId, title }, totalPoints, split: { points: split.points, inr: split.inr, cardId: split.inr > 0 ? (cardId ?? defaultCardId) : undefined } },
      });
      await finish(i);
    } catch (e) {
      toast.error(isApiError(e) ? e.message : 'Something went wrong. Nothing was charged.');
      setBusy(false);
    }
  };

  const confirm = async (body: { otp?: string; cvv?: string }) => {
    if (!intent) return;
    try {
      const i = await call(payments.confirmIntent, { params: { id: intent.id }, body });
      await finish(i);
    } catch (e) {
      throw e;
    }
  };

  const cancelSheet = () => {
    setSheet(null);
    setBusy(false);
  };

  return { kind, title, totalPoints, balance, share: effectiveShare, setShare, split, busy, pay, intent, sheet, confirm, cancelSheet, walletLoaded: !!w, host, registerHost, defaultCardId };
}
export type Checkout = ReturnType<typeof useCheckout>;

/** While a verification sheet is open the slide waits for the customer, it isn't processing yet. */
const waitingLabel = (c: Checkout) => (c.sheet === 'otp' ? 'Waiting for OTP' : c.sheet === 'card' ? 'Waiting for card details' : undefined);

export function slideLabel(c: Checkout, verb = 'Slide to pay') {
  return `${verb} · ${fmtSplit(c.split.points, c.split.inr)}`;
}

/** Pay-your-way + slide to pay + the sheets. Use in the web aside and inline on phone. */
export function CheckoutPanel({ checkout: c, verb = 'Slide to pay', note, hideSlideOnPhone = true, summary, bare, className }: { checkout: Checkout; verb?: string; note?: string; hideSlideOnPhone?: boolean; summary?: { label?: string; sub?: string } | boolean; /** Inside a Card: no inner box around pay-your-way */ bare?: boolean; className?: string }) {
  const notEnough = c.walletLoaded && c.balance <= 0;
  const id = useId();
  return (
    <div
      className={cn('space-y-4', className)}
      ref={(el) => {
        c.registerHost(id, el);
        return () => c.registerHost(id, null);
      }}
    >
      <PayYourWay
        totalPoints={c.totalPoints}
        balance={c.balance}
        share={c.share}
        onShare={c.setShare}
        bare={bare}
        head={
          summary && (
            <div className="flex items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="t-eyebrow text-ink-3">{(typeof summary === 'object' && summary.label) || 'Total'}</p>
                {typeof summary === 'object' && summary.sub && <p className="mt-1 t-caption text-ink-3">{summary.sub}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className="flex items-center justify-end gap-1.5 text-ink">
                  <Coin size={22} />
                  <span className="inline-flex items-baseline gap-1">
                    <span className="t-stat">{fmtNum(c.totalPoints)}</span>
                    <span className="text-[13px] font-semibold text-ink-3">pts</span>
                  </span>
                </p>
                <p className="mt-1 t-caption text-ink-3">Worth {fmtINR(pointsToInr(c.totalPoints))}</p>
              </div>
            </div>
          )
        }
      />
      {notEnough && <p className="t-body-s text-warning">You have no points right now — the full amount goes on your card.</p>}
      <div className={cn(hideSlideOnPhone && 'max-lg:hidden')}>
        <SlideToConfirm label={slideLabel(c, verb)} onConfirm={() => c.pay()} busy={c.busy} waiting={waitingLabel(c)} disabled={!c.walletLoaded} />
        <p className="mt-2.5 flex items-center justify-center gap-1.5 t-caption text-ink-3">
          <Lock className="size-3.5" /> {note ?? 'Secured by Axis Bank. OTP needed for 50,000+ points or any card payment.'}
        </p>
      </div>
      {c.host === id && <CheckoutSheets checkout={c} />}
    </div>
  );
}

/** Phone: slide to pay pinned above the tab bar. */
export function CheckoutBar({ checkout: c, verb = 'Slide to pay' }: { checkout: Checkout; verb?: string }) {
  const id = useId();
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden"
      ref={(el) => {
        c.registerHost(id, el);
        return () => c.registerHost(id, null);
      }}
    >
      <SlideToConfirm size="md" label={slideLabel(c, verb)} onConfirm={() => c.pay()} busy={c.busy} waiting={waitingLabel(c)} disabled={!c.walletLoaded} />
      {c.host === id && <CheckoutSheets checkout={c} />}
    </div>
  );
}

function CheckoutSheets({ checkout: c }: { checkout: Checkout }) {
  return (
    <>
      <OtpSheet checkout={c} />
      <CardSheet checkout={c} />
    </>
  );
}

function useResendTimer(open: boolean, seconds = 30) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!open) return;
    setLeft(seconds);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [open, seconds]);
  return [left, () => setLeft(seconds)] as const;
}

function OtpSheet({ checkout: c }: { checkout: Checkout }) {
  const open = c.sheet === 'otp';
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [left, restart] = useResendTimer(open);
  const submit = async (code = otp) => {
    if (code.length < 6) return;
    setSubmitting(true);
    setErr(null);
    try {
      await c.confirm({ otp: code });
    } catch (e) {
      setErr(isApiError(e) ? e.message : 'Could not confirm');
      setOtp('');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && c.cancelSheet()}
      size="sm"
      title="Confirm with OTP"
      description={`Redeeming ${fmtNum(c.split.points)} points. We sent a 6-digit code to ${c.intent?.otp?.sentTo ?? 'your registered mobile'}.`}
      footer={
        <Button full size="lg" loading={submitting} disabled={otp.length < 6} onClick={() => submit()}>
          Confirm
        </Button>
      }
    >
      <OtpInput fill value={otp} onChange={(v) => (setOtp(v), err && setErr(null))} onComplete={submit} error={!!err} />
      {err && <p className="mt-3 t-body-s text-danger">{err}</p>}
      <div className="mt-4 flex items-center justify-between t-body-s">
        <span className="text-ink-3">{left > 0 ? `Resend in 0:${String(left).padStart(2, '0')}` : 'Didn’t get it?'}</span>
        <button
          type="button"
          disabled={left > 0}
          onClick={async () => {
            if (c.intent) await call(payments.resendOtp, { params: { id: c.intent.id } });
            restart();
            toast('OTP sent again');
          }}
          className="font-bold text-burgundy disabled:text-ink-3"
        >
          Resend OTP
        </button>
      </div>
      {DEMO && <p className="mt-5 rounded-md bg-canvas px-3 py-2 t-caption text-ink-3">Demo: any 6 digits work except 000000.</p>}
    </Sheet>
  );
}

function CardSheet({ checkout: c }: { checkout: Checkout }) {
  const open = c.sheet === 'card';
  const { data: cards } = useApi(account.listCards, undefined, { enabled: open });
  // A credit-card bill can't be paid from a credit card: the rupee part comes from savings, through a debit card.
  const fromSavings = c.kind === 'card_bill';
  const credit = (cards ?? []).filter((x) => (fromSavings ? x.kind === 'debit' : x.kind === 'credit' || x.kind === 'debit'));
  const [cardId, setCardId] = useState(c.defaultCardId);
  const [cvv, setCvv] = useState('');
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    setSubmitting(true);
    setErr(null);
    try {
      await c.confirm({ cvv, otp });
    } catch (e) {
      setErr(isApiError(e) ? e.message : 'Could not complete the payment');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && c.cancelSheet()}
      title={fromSavings ? `Pay ${fmtINR(c.split.inr)} from your savings account` : `Pay ${fmtINR(c.split.inr)} on your card`}
      description={c.split.points > 0 ? `Plus ${fmtNum(c.split.points)} points. Your bank will confirm with an OTP.` : 'Your bank will confirm with an OTP.'}
      footer={
        <Button full size="lg" leading={<ShieldCheck className="size-5" />} loading={submitting} disabled={cvv.length < 3 || otp.length < 6} onClick={submit}>
          Pay {fmtINR(c.split.inr)}
        </Button>
      }
    >
      <RadioCards
        value={cardId}
        onChange={setCardId}
        options={credit.map((k) => ({
          value: k.id,
          label: (
            <span className="flex items-center gap-3">
              <CardArt art={k.art} /> {k.name.replace('Axis Bank ', '')}
            </span>
          ),
          sub: <span className="pl-[52px] t-num">{`${k.network} •••• ${k.last4}`}</span>,
        }))}
      />
      <div className="mt-4 grid min-w-0 grid-cols-1 gap-4">
        <TextField label="CVV" inputMode="numeric" maxLength={4} type="password" autoComplete="cc-csc" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))} className="max-w-[160px]" />
        <div>
          <p className="mb-2 t-body-s font-semibold text-ink-2">Bank OTP sent to {c.intent?.otp?.sentTo}</p>
          <OtpInput fill value={otp} onChange={(v) => (setOtp(v), err && setErr(null))} autoFocus={false} error={!!err} />
        </div>
        {err && <p className="t-body-s text-danger">{err}</p>}
        {DEMO && <p className="rounded-md bg-canvas px-3 py-2 t-caption text-ink-3">Demo: any CVV and OTP work. CVV 000 shows a declined card; OTP 000000 is wrong.</p>}
      </div>
    </Sheet>
  );
}

const ART: Record<string, string> = {
  burgundy: 'linear-gradient(135deg,#b81a5e,#6e0f38 60%,#3a061d)',
  magnus: 'linear-gradient(135deg,#3b3b44,#16161c)',
  atlas: 'linear-gradient(135deg,#1f5c6b,#0d2e3a)',
  select: 'linear-gradient(135deg,#c9a24a,#8a6a24)',
  debit: 'linear-gradient(135deg,#7d2a4f,#4a0a26)',
};

/** Mini Axis card art (40×26) for card pickers. */
export function CardArt({ art, className }: { art: string; className?: string }) {
  return (
    <span aria-hidden className={cn('relative inline-block h-[26px] w-10 shrink-0 overflow-hidden rounded-[5px] shadow-[0_2px_6px_rgb(27_27_34/.25)]', className)} style={{ background: ART[art] ?? ART.burgundy }}>
      <span className="absolute left-[5px] top-[8px] h-[7px] w-[9px] rounded-[2px] bg-gradient-to-br from-[#f3d88a] to-[#c9a24a]" />
      <span className="absolute bottom-[4px] right-[5px] h-[3px] w-[12px] rounded-full bg-white/70" />
    </span>
  );
}
