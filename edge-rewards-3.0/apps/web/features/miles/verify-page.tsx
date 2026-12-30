'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowRight, Info, Lock, Plane } from 'lucide-react';
import { use, useEffect, useState } from 'react';
import { miles, notifications, orders, wallet, type Membership } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApiMutation, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useMounted } from '@/features/deals/kit';
import { AhaTip, BrandLogo, Button, Card, Divider, EmptyState, ErrorState, KV, OtpInput, PageHeader } from '@/components/ui';
import { FlowCard, FlowSkeleton, PhoneBar, partnerOut, ratioLabel, usePartnerFlow, type Partner } from './kit';

export function VerifyPage({ params }: { params: Promise<{ partner: string }> }) {
  const { partner: id } = use(params);
  const f = usePartnerFlow(id);
  const router = useRouter();
  const notLinked = !f.isPending && !f.error && f.partner && !f.membership;
  useEffect(() => {
    if (notLinked) router.replace(`/miles/${id}/link`);
  }, [notLinked, id, router]);
  if (f.error)
    return (
      <>
        <PageHeader back={{ href: '/miles', label: 'Points/Miles Transfer' }} eyebrow="Points/Miles Transfer" lead="Something went " accent="wrong" />
        <div className="container-edge pb-12">
          <Card>
            <ErrorState error={f.error} onRetry={f.refetch} />
          </Card>
        </div>
      </>
    );
  if (f.isPending || !f.partner || !f.limits || !f.membership) return <FlowSkeleton />;
  return <VerifyView p={f.partner} min={f.limits.minMiles} membership={f.membership} />;
}

function VerifyView({ p, min, membership }: { p: Partner; min: number; membership: Membership }) {
  const router = useRouter();
  const amount = Number(useSearchParams().get('miles')) || 0;
  const mounted = useMounted();
  const { data: walletData } = useWallet();
  const w = mounted ? walletData : undefined;
  const out = partnerOut(p, amount);
  const [t, setT] = useState<miles.Transfer | null>(null);
  const [otp, setOtp] = useState('');
  const [otpKey, setOtpKey] = useState(0);
  const [otpErr, setOtpErr] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!t) return;
    setNow(Date.now());
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [t]);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));
  // The OTP opens below the summary: bring it into view (on phone it would sit behind the bottom bar).
  const tid = t?.id;
  useEffect(() => {
    if (!tid) return;
    // Phone: centre it above the bottom bar. Web: only nudge it into view so the sticky rail never slides under the header.
    const s = setTimeout(() => {
      const el = document.getElementById('otp-section');
      if (!el) return;
      if (window.matchMedia('(min-width: 1024px)').matches) {
        const r = el.getBoundingClientRect();
        const over = r.bottom - (window.innerHeight - 24);
        if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' });
      } else el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 260);
    return () => clearTimeout(s);
  }, [tid]);

  const create = useApiMutation(miles.createTransfer, {
    onSuccess: (x) => {
      setT(x);
      setErr(null);
      setResendAt(Date.now() + (x.otp?.resendInSec ?? 30) * 1000);
    },
    onError: (e) => setErr(e.message),
  });
  const confirm = useApiMutation(miles.confirmTransfer, {
    invalidates: [wallet.getWallet, wallet.history, miles.overview, miles.listTransfers, miles.getPartner, orders.listOrders, notifications.listNotifications],
    onSuccess: (x) => router.push(`/miles/transfers/${x.id}?new=1`, { transitionTypes: ['nav-up'] } as never),
    onError: (e) => {
      if (e.code === 'otp_invalid' || e.code === 'otp_expired') {
        setOtpErr(e.code === 'otp_expired' ? 'That OTP has expired. Send a new one.' : e.message);
        setOtp('');
        setOtpKey((k) => k + 1);
      } else setErr(e.message);
    },
  });
  const resend = useApiMutation(miles.resendOtp, {
    onSuccess: (x) => {
      setT(x);
      setOtp('');
      setOtpErr(null);
      setResendAt(Date.now() + (x.otp?.resendInSec ?? 30) * 1000);
    },
    onError: (e) => setOtpErr(e.message),
  });

  const submit = (code = otp) => {
    if (!t || code.length !== 6 || confirm.isPending) return;
    setOtpErr(null);
    confirm.mutate({ params: { id: t.id }, body: { otp: code } });
  };
  const primary = () => (t ? submit() : create.mutate({ body: { partnerId: p.id, miles: amount } }));

  const header = (
    <PageHeader back={{ href: `/miles/${p.id}?miles=${amount}`, label: 'Change amount' }} eyebrow="Points/Miles Transfer" lead="Review and " accent="confirm" phoneTitle="Review and confirm" />
  );

  if (amount < min || (w && amount > w.miles))
    return (
      <>
        {header}
        <div className="container-edge pb-12">
          <Card>
            <EmptyState
              icon={<AlertCircle />}
              title={amount < min ? 'Choose an amount first' : 'That is more than your balance'}
              body={amount < min ? `The minimum transfer is ${fmtNum(min)} EDGE Miles.` : `You have ${fmtNum(w!.miles)} EDGE Miles.`}
              action={<Button href={`/miles/${p.id}`}>Choose an amount</Button>}
            />
          </Card>
        </div>
      </>
    );

  const cta = t ? 'Confirm transfer' : 'Get OTP to confirm';
  const busy = create.isPending || confirm.isPending;

  return (
    <>
      {header}
      <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <FlowCard step={3}>
            {/* From → to */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 lg:gap-6">
              <div className="flex flex-col items-center text-center">
                <span className="grid size-14 place-items-center rounded-[22%] bg-burgundy text-white">
                  <Plane className="size-7" aria-hidden />
                </span>
                <p className="mt-3 t-stat-s text-ink">{fmtNum(amount)}</p>
                <p className="t-caption text-ink-3">EDGE Miles</p>
              </div>
              <span className="grid size-10 place-items-center rounded-full bg-lavender text-burgundy">
                <ArrowRight className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col items-center text-center">
                <BrandLogo src={p.logo} name={p.name} size={56} />
                <p className="mt-3 t-stat-s text-burgundy">{fmtNum(out)}</p>
                <p className="t-caption text-ink-3">{p.unit}</p>
              </div>
            </div>

            <dl className={cn('mt-6 divide-y divide-line border-y border-line lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-5 lg:divide-y-0 lg:py-6', t && 'max-lg:hidden')}>
              <Row label="To" value={`${p.programme} ${membership.memberNumber}`} />
              <Row label="Name on account" value={membership.nameOnAccount} />
              <Row label="Ratio" value={ratioLabel(p)} />
              <Row label="Fee" value="None" />
              <Row label="Arrives" value={p.eta} />
              <Row label="EDGE Miles after" value={w ? fmtNum(w.miles - amount) : '—'} />
            </dl>
            <p className={cn('mt-4 flex items-start gap-2 t-body-s text-ink-2', t && 'max-lg:hidden')}>
              <Info className="mt-0.5 size-4 shrink-0 text-burgundy" aria-hidden />
              Once sent, a transfer can&apos;t be reversed. Check the membership number before you confirm.
            </p>

            {err && (
              <div role="alert" className="mt-5 flex items-start gap-3 rounded-lg bg-danger-soft p-4">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                <p className="t-body-s text-ink">{err}</p>
              </div>
            )}

            <AnimatePresence initial={false}>
              {t && (
                <motion.section id="otp-section" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="scroll-mb-32 overflow-hidden" aria-label="One-time password">
                  <Divider className="my-6" />
                  <h2 className="flex items-center gap-2 t-h4 text-ink">
                    <Lock className="size-[18px] text-burgundy" aria-hidden /> Enter the OTP
                  </h2>
                  <p className="mt-1 t-body-s text-ink-2">
                    Sent by SMS to <span className="whitespace-nowrap">{t.otp?.sentTo}</span>. <span className="whitespace-nowrap">Valid for 3 minutes.</span>
                  </p>
                  <div className="mt-4">
                    <OtpInput
                      key={otpKey}
                      value={otp}
                      onChange={(v) => (setOtp(v), otpErr && setOtpErr(null))}
                      onComplete={(v) => submit(v)}
                      error={!!otpErr}
                    />
                  </div>
                  {otpErr && (
                    <p className="mt-3 t-caption font-semibold text-danger" role="alert">
                      {otpErr}
                    </p>
                  )}
                  <div className="mt-2 flex min-h-6 items-center justify-between gap-2">
                    <p className="t-caption text-ink-3">{confirm.isPending ? 'Checking…' : ' '}</p>
                    {wait > 0 ? (
                      <p className="t-caption text-ink-3">
                        Resend in <span className="t-num">0:{String(wait).padStart(2, '0')}</span>
                      </p>
                    ) : (
                      <Button variant="link" className="t-caption" loading={resend.isPending} onClick={() => resend.mutate({ params: { id: t.id } })}>
                        Resend OTP
                      </Button>
                    )}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </FlowCard>

          <aside className="mt-4 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            <Card className="p-6 max-lg:hidden">
              <p className="t-eyebrow text-ink-3">You are sending</p>
              <p className="mt-2 t-stat-l text-burgundy">{fmtNum(out)}</p>
              <p className="t-body-s font-semibold text-ink-2">{p.unit}</p>
              <Divider className="my-4" />
              <KV label="From" value={`${fmtNum(amount)} EDGE Miles`} />
              <KV label="To" value={`${p.programme} ${membership.memberNumber}`} />
              <KV label="Arrives" value={p.eta} />
              <Button size="lg" full className="mt-5" loading={busy} disabled={!!t && otp.length !== 6} onClick={primary} trailing={!t ? <ArrowRight className="size-4" aria-hidden /> : undefined}>
                {cta}
              </Button>
              {!t && <p className="mt-3 text-center t-caption text-ink-3">We send a one-time password to your mobile.</p>}
            </Card>
            <AhaTip>We only send miles to an account in your name: {membership.nameOnAccount}.</AhaTip>
          </aside>
        </div>
      </div>
      <PhoneBar>
        <Button size="lg" full loading={busy} disabled={!!t && otp.length !== 6} onClick={primary}>
          {cta}
        </Button>
      </PhoneBar>
    </>
  );
}

/** Phone: label left, value right. Web: label-over-value cells in two columns (short eye travel). */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 py-2.5 lg:block lg:min-h-0 lg:py-0">
      <dt className="shrink-0 t-body-s text-ink-2 lg:t-caption lg:text-ink-3">{label}</dt>
      <dd className="min-w-0 text-right t-body-s font-semibold text-ink lg:mt-0.5 lg:text-left lg:t-body">{value}</dd>
    </div>
  );
}
