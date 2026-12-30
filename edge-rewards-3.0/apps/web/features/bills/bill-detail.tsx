'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { CalendarClock, ChevronRight, CircleCheck, Repeat, Search, Trash2, TriangleAlert } from 'lucide-react';
import { bills, home, isApiError } from '@edge/api';
import { fmtDate, fmtDay, fmtDayMonth, fmtINR, fmtNum, fmtTime, inrToPoints } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, Button, Card, Chip, ChipRow, EmptyState, ErrorState, KV, PageHeader, Points, Sheet, Skeleton, TextField, toast } from '@/components/ui';
import { BbpsNote, BillerMark, CardTitle, dueText, MiniBarLabels, MiniBars, MoreLink, PaidWith, RowsSkeleton, titleCase, TwoCol } from './shared';

type Detail = NonNullable<ReturnType<typeof useApi<typeof bills.account>>['data']>;

export function BillDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: a, error, refetch } = useApi(bills.account, { params: { id } });
  useEffect(() => {
    if (a?.category === 'credit-card') router.replace(a.href);
  }, [a, router]);

  if (error)
    return (
      <>
        <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Bill Pay" lead="Biller " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? (
            <EmptyState icon={<Search />} title="This biller isn't saved" body="It may have been removed. Add it again in a few seconds." action={<Button href="/bills#categories">Add a biller</Button>} />
          ) : (
            <ErrorState error={error} onRetry={refetch} />
          )}
        </div>
      </>
    );
  if (!a || a.category === 'credit-card') return <DetailSkeleton />;
  return <DetailBody a={a} />;
}

function DetailBody({ a }: { a: Detail }) {
  const recharge = a.mode === 'recharge';
  const [amount, setAmount] = useState<number>(recharge ? suggested(a) : 0);
  const payHref = recharge ? `/bills/${a.id}/pay?amount=${amount}` : `/bills/${a.id}/pay`;
  const canPay = recharge ? amount >= 100 && amount <= 10000 : !!a.bill;

  return (
    <>
      <PageHeader
        back={{ href: '/bills', label: 'Bill Pay' }}
        eyebrow={a.categoryName}
        lead={splitName(a.billerName)[0]}
        accent={splitName(a.billerName)[1]}
        phoneTitle={a.billerName}
        sub={[a.nickname, a.consumer, titleCase(a.customerName)].filter(Boolean).join(' · ')}
      />
      <div className={cn('container-edge lg:pb-16', canPay ? 'pb-[calc(110px+env(safe-area-inset-bottom))]' : 'pb-16')}>
        <TwoCol
          main={
            <>
              {recharge ? <RechargeCard a={a} amount={amount} setAmount={setAmount} payHref={payHref} canPay={canPay} /> : a.bill ? <BillCard a={a} /> : <PaidCard a={a} />}
              <Insight a={a} />
              {a.usage.length >= 2 && (
                <Card className="overflow-hidden">
                  <CardTitle action={<span className="t-caption text-ink-3">Last {a.usage.length} bills</span>}>Your bills over time</CardTitle>
                  <div className="px-4 pb-5 lg:px-5">
                    <MiniBars data={a.usage.map((u) => ({ label: u.month, value: u.amountInr }))} highlightLast={!!a.bill} />
                    <MiniBarLabels data={a.usage.map((u) => ({ label: u.month }))} />
                  </div>
                </Card>
              )}
              {a.tolls.length > 0 && (
                <Card className="overflow-hidden">
                  <CardTitle>Recent tolls</CardTitle>
                  <div className="divide-y divide-line border-t border-line">
                    {a.tolls.map((t) => (
                      <div key={t.id} className="flex min-h-16 items-center gap-3 px-4 py-3 lg:px-5">
                        <span className="min-w-0 flex-1">
                          {/* "Khalapur toll plaza · Mumbai–Pune Expressway" → plaza as the title, road with the time below */}
                          <span className="block truncate t-body-s font-bold text-ink">{t.plaza.split(' · ')[0]}</span>
                          <span className="block truncate t-caption text-ink-3">
                            {[t.plaza.split(' · ')[1], `${fmtDay(t.at)}, ${fmtTime(t.at)}`].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="t-num t-body-s font-bold text-ink">−{fmtINR(t.amountInr)}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              <History a={a} />
            </>
          }
          rail={
            <>
              {!recharge && <AutopayCard a={a} />}
              <DetailsCard a={a} />
            </>
          }
        />
      </div>
      {canPay && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <Button href={payHref} size="lg" full transitionTypes={['nav-forward']}>
            {recharge ? `Recharge ${fmtINR(amount)}` : `Pay ${fmtINR(a.bill!.amountInr)}`}
          </Button>
        </div>
      )}
    </>
  );
}

const inr2 = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** "Adani Electricity" → lead "Adani ", accent "Electricity": the accent lands on the biller, never on a nickname. */
function splitName(name: string): [string, string] {
  const i = name.lastIndexOf(' ');
  return i < 0 ? ['', name] : [name.slice(0, i + 1), name.slice(i + 1)];
}

function suggested(a: Detail) {
  if (a.category === 'fastag') return (a.balanceInr ?? 0) < 300 ? 1000 : 500;
  return a.lastPayment?.amountInr ?? 500;
}

/* ---------------- current bill ---------------- */
function BillCard({ a }: { a: Detail }) {
  const b = a.bill!;
  const overdue = b.dueInDays < 0;
  const badge =
    a.status === 'autopay' ? (
      <Badge tone="brand" icon={<Repeat className="size-3" />}>
        Autopay on
      </Badge>
    ) : (
      <Badge tone={overdue ? 'danger' : b.dueInDays <= 3 ? 'brand' : 'neutral'}>{dueText(b.dueInDays)}</Badge>
    );
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-4 px-5 pt-5 lg:px-6 lg:pt-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} />
          <div className="min-w-0">
            <p className="truncate t-body font-bold text-ink">{b.period} bill</p>
            <p className="truncate t-caption text-ink-3">Bill no. {b.number}</p>
            <div className="mt-1.5 sm:hidden">{badge}</div>
          </div>
        </div>
        <div className="max-sm:hidden">{badge}</div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-5 pb-5 pt-5 lg:px-6">
        <div>
          <p className="t-eyebrow text-ink-3">Amount due</p>
          <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(b.amountInr)}</p>
          <p className={cn('mt-2 t-body-s', overdue ? 'font-bold text-danger' : 'text-ink-2')}>
            Due {fmtDay(b.dueOn)} · billed {fmtDayMonth(b.billDate)}
          </p>
          <p className="mt-2 flex items-center gap-1.5 t-body-s text-ink-2">
            or <Points value={inrToPoints(b.amountInr)} size="md" tone="brand" />
          </p>
        </div>
        <Button href={`/bills/${a.id}/pay`} size="lg" className="max-lg:hidden min-w-[200px]" transitionTypes={['nav-forward']}>
          Pay {fmtINR(b.amountInr)}
        </Button>
      </div>
      {a.status === 'autopay' && a.autopay?.nextRunOn && (
        <p className="mx-5 mb-5 flex items-center gap-2 rounded-md bg-lavender px-3.5 py-2.5 t-body-s text-ink lg:mx-6">
          <CalendarClock className="size-4 shrink-0 text-burgundy" />
          Autopay will pay this on {fmtDay(a.autopay.nextRunOn)}. You can still pay it now.
        </p>
      )}
      <div className="border-t border-line px-5 py-4 lg:px-6">
        <p className="mb-1 t-eyebrow text-ink-3">Bill details</p>
        {/* A receipt table: every line to 2 decimals so the right edge lines up. */}
        {b.breakup.map((l) => (
          <KV key={l.label} label={l.label} value={inr2(l.amountInr)} />
        ))}
        <KV label="Total" value={inr2(b.amountInr)} strong />
      </div>
    </Card>
  );
}

function PaidCard({ a }: { a: Detail }) {
  return (
    <Card className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center lg:p-6">
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-success-soft text-success">
        <CircleCheck className="size-7" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="t-h4 text-ink">Nothing due right now</p>
        <p className="mt-1 t-body-s text-ink-2">
          {a.lastPayment ? (
            <>
              Last paid <b className="t-num font-bold text-ink">{fmtINR(a.lastPayment.amountInr)}</b> on {fmtDate(a.lastPayment.paidAt)}.{' '}
            </>
          ) : null}
          {a.nextBillOn ? `Next bill around ${fmtDayMonth(a.nextBillOn)}.` : 'We will show the next bill as soon as it arrives.'}
        </p>
      </div>
      {a.lastPayment && (
        <Button href={`/bills/receipts/${a.lastPayment.id}`} variant="secondary" transitionTypes={['nav-forward']}>
          View receipt
        </Button>
      )}
    </Card>
  );
}

function RechargeCard({ a, amount, setAmount, payHref, canPay }: { a: Detail; amount: number; setAmount: (n: number) => void; payHref: string; canPay: boolean }) {
  const low = a.status === 'low';
  const presets = a.category === 'fastag' ? [500, 1000, 2000] : [299, 449, 599];
  const [custom, setCustom] = useState('');
  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-4 px-5 pt-5 lg:px-6 lg:pt-6">
        <div className="flex min-w-0 items-center gap-3.5">
          <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} />
          <div className="min-w-0">
            <p className="truncate t-body font-bold text-ink">{a.category === 'fastag' ? a.consumer : a.billerName}</p>
            <p className="truncate t-caption text-ink-3">{a.category === 'fastag' ? 'Car / jeep / van · Class 4' : a.consumer}</p>
          </div>
        </div>
        {low && (
          <Badge tone="warning" icon={<TriangleAlert className="size-3" />}>
            Low balance
          </Badge>
        )}
      </div>
      <div className="px-5 pt-5 lg:px-6">
        <p className="t-eyebrow text-ink-3">Balance</p>
        <p className="mt-1.5 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(a.balanceInr ?? 0)}</p>
        <p className="mt-2 t-body-s text-ink-2">
          {low ? (a.category === 'fastag' ? 'Tolls may be declined below ₹300. Recharge before your next drive.' : 'Recharge soon to keep your channels running.') : 'You are good for now.'}
        </p>
      </div>
      <div className="mt-5 border-t border-line px-5 py-5 lg:px-6">
        <p className="mb-2.5 t-body-s font-semibold text-ink-2">Recharge amount</p>
        <ChipRow>
          {presets.map((p) => (
            <Chip
              key={p}
              selected={amount === p && !custom}
              onClick={() => {
                setCustom('');
                setAmount(p);
              }}
            >
              {fmtINR(p)}
            </Chip>
          ))}
        </ChipRow>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start">
          <TextField
            aria-label="Other amount"
            placeholder="Other amount"
            inputMode="numeric"
            leading={<span className="font-semibold">₹</span>}
            value={custom}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 5);
              setCustom(v);
              setAmount(Number(v) || 0);
            }}
            error={custom && (amount < 100 || amount > 10000) ? 'Recharge between ₹100 and ₹10,000' : undefined}
            className="sm:max-w-[220px]"
          />
          {canPay ? (
            <Button href={payHref} size="lg" className="max-lg:hidden min-w-[200px]" transitionTypes={['nav-forward']}>
              Recharge {fmtINR(amount)}
            </Button>
          ) : (
            <Button disabled size="lg" className="max-lg:hidden min-w-[200px]">
              Recharge {fmtINR(amount)}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ---------------- one AHA! tip ---------------- */
function Insight({ a }: { a: Detail }) {
  if (a.category === 'fastag' && a.status === 'low')
    return <AhaTip>A Mumbai–Pune round trip costs about ₹880 in tolls. ₹1,000 keeps you covered for the weekend.</AhaTip>;
  if (a.usage.length >= 4 && a.bill) {
    const prev = a.usage.slice(0, -1);
    const avg = prev.reduce((s, u) => s + u.amountInr, 0) / prev.length;
    const pct = Math.round(((a.bill.amountInr - avg) / avg) * 100);
    if (Math.abs(pct) < 8) return null;
    return (
      <AhaTip>
        This bill is <b className="font-bold">{Math.abs(pct)}% {pct > 0 ? 'higher' : 'lower'}</b> than your average of {fmtINR(avg)}.
        {pct > 0 ? ' Pay it with points and keep the card free.' : ''}
      </AhaTip>
    );
  }
  return null;
}

/* ---------------- history ---------------- */
function History({ a }: { a: Detail }) {
  return (
    <Card className="overflow-hidden">
      <CardTitle action={<MoreLink href="/bills/history">All payments</MoreLink>}>Payment history</CardTitle>
      {a.history.length === 0 ? (
        <p className="border-t border-line px-5 py-6 t-body-s text-ink-3">No payments yet. Your receipts will show here.</p>
      ) : (
        <div className="divide-y divide-line border-t border-line">
          {a.history.map((r) => (
            <Link key={r.id} href={`/bills/receipts/${r.id}`} transitionTypes={['nav-forward']} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-canvas/60 lg:px-5">
              <span className="min-w-0 flex-1">
                <span className="block truncate t-body-s font-bold text-ink">{r.period ?? (a.mode === 'recharge' ? 'Recharge' : 'Payment')}</span>
                <span className="flex items-center gap-1 truncate t-caption text-ink-2">
                  {fmtDate(r.paidAt)} · <PaidWith r={r} />
                  {r.autopay && <span>· Autopay</span>}
                </span>
              </span>
              <span className="t-num t-body-s font-bold text-ink">{fmtINR(r.amountInr)}</span>
              <ChevronRight className="size-4 shrink-0 text-ink-3" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ---------------- rail ---------------- */
const PAY_FROM = { points: 'EDGE REWARD Points', card: 'Card only', points_card: 'Points first, then card' } as const;
const PAY_ON = { on_bill: 'when the bill arrives', before_due: '3 days before due', on_due: 'on the due date' } as const;

function AutopayCard({ a }: { a: Detail }) {
  const ap = a.autopay;
  const on = !!ap?.enabled;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="t-h4 text-ink">Autopay</p>
        <Badge tone={on ? 'brand' : 'neutral'}>{on ? 'On' : 'Off'}</Badge>
      </div>
      {on ? (
        <div className="mt-3 space-y-1 t-body-s text-ink-2">
          <p>
            Pays up to <b className="t-num text-ink">{fmtINR(ap!.maxInr)}</b> {PAY_ON[ap!.payOn]}.
          </p>
          <p>From: {PAY_FROM[ap!.payFrom]}</p>
          {ap!.nextRunOn && <p>Next: {fmtDay(ap!.nextRunOn)}</p>}
        </div>
      ) : (
        <p className="mt-2 t-body-s text-ink-2">Pay this bill automatically every month, with points or your card. We remind you 2 days before.</p>
      )}
      <Button href={`/bills/${a.id}/autopay`} variant="secondary" full className="mt-4" transitionTypes={['nav-forward']}>
        {on ? 'Change autopay' : 'Set up autopay'}
      </Button>
    </Card>
  );
}

function DetailsCard({ a }: { a: Detail }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const remove = useApiMutation(bills.removeAccount, {
    invalidates: [bills.overview, home.homeFeed],
    onSuccess: () => {
      toast.success(`${a.billerName} removed`);
      router.push('/bills', { transitionTypes: ['nav-back'] } as never);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card className="p-5">
      <p className="mb-2 t-h4 text-ink">Biller details</p>
      <KV label="Biller" value={a.billerName} />
      <KV label="Category" value={a.categoryName} />
      <KV label="Account" value={a.consumer} />
      <KV label="Name on account" value={titleCase(a.customerName)} />
      <BbpsNote className="mt-4" />
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex min-h-11 items-center gap-1.5 t-body-s font-bold text-danger hover:underline">
        <Trash2 className="size-4" /> Remove biller
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        size="sm"
        title={`Remove ${a.billerName}?`}
        description={a.autopay?.enabled ? 'This also turns off autopay. Your receipts stay in payment history.' : 'Your receipts stay in payment history. You can add it again any time.'}
        footer={
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button variant="secondary" size="lg" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button variant="destructive" size="lg" loading={remove.isPending} onClick={() => remove.mutate({ params: { id: a.id } })}>
              Remove
            </Button>
          </div>
        }
      >
        <div className="flex items-center gap-3 rounded-lg p-3 ring-1 ring-inset ring-line">
          <BillerMark logo={a.logo} icon={a.icon} name={a.billerName} size={36} />
          <span className="min-w-0">
            <span className="block truncate t-body-s font-bold text-ink">{a.billerName}</span>
            <span className="block truncate t-caption text-ink-3">{a.consumer}</span>
          </span>
        </div>
      </Sheet>
    </Card>
  );
}

export function DetailSkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-10 w-80 max-w-full" />
      <div className="mt-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-[14px]" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="mt-6 h-11 w-44" />
            <Skeleton className="mt-3 h-3.5 w-56" />
          </Card>
          <RowsSkeleton rows={4} />
        </div>
        <Card className="mt-6 h-48 p-5 lg:mt-0">
          <Skeleton className="h-4 w-24" />
        </Card>
      </div>
    </div>
  );
}
