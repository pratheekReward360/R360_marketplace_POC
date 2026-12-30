'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CircleCheck, Pencil, Search } from 'lucide-react';
import { bills, home, isApiError } from '@edge/api';
import { fmtDay, fmtINR } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Chip, ChipRow, Divider, EmptyState, ErrorState, KV, PageHeader, Skeleton, TextField, Timeline, toast } from '@/components/ui';
import { BbpsNote, BillerMark, titleCase, TwoCol } from './shared';

const NICKS = ['Home', 'Office', 'Parents', 'Mine'];
/** Demo numbers in field hints only when explicitly asked for (never in customer-facing reviews). */
const DEMO = process.env.NEXT_PUBLIC_SHOW_DEMO_HINTS === '1';

export function AddBiller({ params }: { params: Promise<{ biller: string }> }) {
  const { biller: id } = use(params);
  const { data: b, error, refetch } = useApi(bills.biller, { params: { id } });
  if (error)
    return (
      <>
        <PageHeader back={{ href: '/bills', label: 'Bill Pay' }} eyebrow="Add biller" lead="Biller " accent="not found" />
        <div className="container-edge pb-16">
          {isApiError(error) && error.status === 404 ? (
            <EmptyState icon={<Search />} title="We couldn't find this biller" body="It may have moved. Pick it again from its category." action={<Button href="/bills#categories">See categories</Button>} />
          ) : (
            <ErrorState error={error} onRetry={refetch} />
          )}
        </div>
      </>
    );
  if (!b) return <AddBillerSkeleton />;
  return <AddForm b={b} />;
}

type BillerFull = NonNullable<ReturnType<typeof useApi<typeof bills.biller>>['data']>;

function AddForm({ b }: { b: BillerFull }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(b.fields.map((f) => [f.key, ''])));
  const [touched, setTouched] = useState(false);
  const [nickname, setNickname] = useState('');
  const [serverErr, setServerErr] = useState<{ msg: string; accountId?: string } | null>(null);
  const fetchBill = useApiMutation(bills.fetchBill);
  const add = useApiMutation(bills.addAccount, { invalidates: [bills.overview, home.homeFeed] });
  const result = fetchBill.data;
  const foundRef = useRef<HTMLDivElement>(null);
  const recharge = b.mode === 'recharge';

  const errors = Object.fromEntries(
    b.fields.map((f) => {
      const v = (values[f.key] ?? '').replace(/\s+/g, '');
      return [f.key, !v ? `Enter your ${f.label.toLowerCase()}` : new RegExp(f.pattern).test(v) ? null : `That doesn't look right. It should look like ${f.example}.`];
    }),
  );
  const valid = Object.values(errors).every((e) => !e);

  const onFetch = () => {
    setTouched(true);
    setServerErr(null);
    if (!valid) return;
    fetchBill.mutate(
      { params: { id: b.id }, body: { fields: values } },
      {
        onSuccess: () => {
          // Close the keyboard and bring the result into view (on phone it would sit under the action bar).
          (document.activeElement as HTMLElement | null)?.blur();
          setTimeout(() => foundRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
        },
        onError: (e) => setServerErr({ msg: e.message, accountId: e.code === 'already_added' ? (e.details as { accountId?: string })?.accountId : undefined }),
      },
    );
  };

  const onSave = (then: 'pay' | 'view') =>
    add.mutate(
      { body: { billerId: b.id, fields: values, nickname: nickname.trim() || undefined } },
      {
        onSuccess: (acc) => {
          toast.success(`${acc.billerName} saved`);
          router.push(then === 'pay' ? `/bills/${acc.id}/pay` : `/bills/${acc.id}`, { transitionTypes: ['nav-forward'] } as never);
        },
        onError: (e) => toast.error(e.message),
      },
    );

  if (b.id === 'axis-credit-card') {
    return (
      <>
        <PageHeader back={{ href: '/bills/c/credit-card', label: 'Credit card' }} eyebrow="Add biller" lead="Your Axis card is " accent="already here" />
        <div className="container-edge pb-16">
          <Card className="max-w-[640px] p-6">
            <p className="t-body text-ink-2">Axis Bank credit cards are linked to EDGE REWARDS automatically. Pay all or part of the bill with points.</p>
            <Button href="/bills/card" className="mt-5">
              Pay with points
            </Button>
          </Card>
        </div>
      </>
    );
  }

  const primaryLabel = !result ? (recharge ? 'Check balance' : 'Fetch bill') : recharge ? 'Save and recharge' : result.bill ? `Save and pay ${fmtINR(result.bill.amountInr)}` : 'Save biller';

  const form = (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3.5 border-b border-line px-5 py-4 lg:px-6">
        <BillerMark logo={b.logo} icon={b.icon} name={b.name} />
        <div className="min-w-0">
          <p className="truncate t-body font-bold text-ink">{b.name}</p>
          <p className="truncate t-body-s text-ink-2">
            {b.category.name} · {b.states ? b.states.join(', ') : 'All India'}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 px-5 py-5 lg:px-6 lg:py-6">
        {b.fields.map((f) => (
          <TextField
            key={f.key}
            label={f.label}
            placeholder={f.placeholder}
            hint={DEMO && !result ? `${f.hint}. Demo: try ${f.example}` : f.hint}
            inputMode={f.inputMode}
            autoComplete="off"
            autoCapitalize={f.inputMode === 'text' ? 'characters' : undefined}
            value={values[f.key] ?? ''}
            readOnly={!!result}
            error={(touched && errors[f.key]) || (serverErr && !serverErr.accountId && f === b.fields[0] ? serverErr.msg : undefined)}
            onChange={(e) => {
              setServerErr(null);
              setValues((v) => ({ ...v, [f.key]: e.target.value }));
            }}
            onKeyDown={(e) => e.key === 'Enter' && onFetch()}
            className={cn(result && '[&_input]:bg-canvas [&_input]:text-ink-2 [&_input:read-only]:ring-1 [&_input:read-only]:ring-line')}
          />
        ))}
        <div>
          <TextField label="Nickname (optional)" placeholder="e.g. Home" maxLength={24} value={nickname} onChange={(e) => setNickname(e.target.value)} hint="Helps you tell billers apart." />
          <ChipRow className="mt-2.5">
            {NICKS.map((n) => (
              <Chip key={n} selected={nickname === n} onClick={() => setNickname(nickname === n ? '' : n)}>
                {n}
              </Chip>
            ))}
          </ChipRow>
        </div>
        {serverErr?.accountId && (
          <div className="rounded-md bg-blush px-4 py-3 t-body-s text-ink">
            {serverErr.msg}{' '}
            <Link href={`/bills/${serverErr.accountId}`} className="tap-target font-bold text-burgundy underline-offset-4 hover:underline">
              Open it
            </Link>
          </div>
        )}
      </div>
      {!result && (
        <div className="flex justify-end border-t border-line px-6 py-4 max-lg:hidden">
          <Button size="lg" className="min-w-[220px]" loading={fetchBill.isPending} onClick={onFetch}>
            {primaryLabel}
          </Button>
        </div>
      )}
    </Card>
  );

  const found = (
    <AnimatePresence>
      {result && (
        <motion.div ref={foundRef} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="scroll-mt-[72px] lg:scroll-mt-[150px]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4 lg:px-6">
              <p className="flex items-center gap-2 t-body font-bold text-success">
                <CircleCheck className="size-5" /> {recharge ? 'Account found' : result.bill ? 'Bill found' : 'Account found'}
              </p>
              <button type="button" onClick={() => fetchBill.reset()} className="tap-target inline-flex items-center gap-1.5 t-body-s font-bold text-burgundy">
                <Pencil className="size-3.5" /> Edit
              </button>
            </div>
            <div className="px-5 py-5 lg:px-6">
              <p className="t-eyebrow text-ink-3">{recharge ? 'Current balance' : result.bill ? 'Amount due' : 'Nothing due'}</p>
              <p className="mt-1 t-num t-h1 font-bold !leading-none text-ink">{fmtINR(recharge ? (result.balanceInr ?? 0) : (result.bill?.amountInr ?? 0))}</p>
              {result.bill && <p className="mt-2 t-body-s font-semibold text-burgundy">Due {fmtDay(result.bill.dueOn)}</p>}
              <Divider className="my-4" />
              <KV label="Name on account" value={titleCase(result.customerName)} />
              <KV label={b.fields[0]!.label} value={result.consumer} />
              {result.bill && (
                <>
                  <KV label="Bill period" value={result.bill.period} />
                  <KV label="Bill number" value={result.bill.number} />
                </>
              )}
            </div>
            <div className="flex justify-end gap-3 border-t border-line px-6 py-4 max-lg:hidden">
              {(recharge || result.bill) && (
                <Button variant="secondary" size="lg" disabled={add.isPending} onClick={() => onSave('view')}>
                  Save for later
                </Button>
              )}
              <Button size="lg" className="min-w-[220px]" loading={add.isPending} onClick={() => onSave(recharge || result.bill ? 'pay' : 'view')}>
                {primaryLabel}
              </Button>
            </div>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const actions = (
    <div className="grid gap-1">
      <Button size="lg" full loading={fetchBill.isPending || add.isPending} onClick={() => (result ? onSave(recharge || result.bill ? 'pay' : 'view') : onFetch())}>
        {primaryLabel}
      </Button>
      {result && (recharge || result.bill) && (
        <Button variant="link" disabled={add.isPending} onClick={() => onSave('view')} className="h-10 justify-self-center">
          Save for later
        </Button>
      )}
    </div>
  );

  return (
    <>
      <PageHeader back={{ href: `/bills/c/${b.category.id}`, label: b.category.name }} eyebrow="Add biller" lead="Add " accent={b.shortName} phoneTitle={b.shortName} sub={recharge ? 'Enter your details to check the balance and recharge.' : 'Enter your details. We fetch your latest bill.'} />
      <div className="container-edge pb-[calc(160px+env(safe-area-inset-bottom))] lg:pb-16">
        <TwoCol
          main={
            <>
              {form}
              {found}
            </>
          }
          rail={
            <>
              <Card className="p-5">
                <p className="mb-4 t-h4 text-ink">What happens next</p>
                <Timeline
                  items={[
                    { title: recharge ? 'We check your balance' : 'We fetch your bill', sub: 'Straight from the biller on Bharat BillPay.', state: result ? 'done' : 'current' },
                    { title: 'Save the biller', sub: 'It shows up in Bill Pay with every due date.', state: result ? 'current' : 'todo' },
                    { title: 'Pay with points, card or both', sub: 'Get a BBPS receipt instantly. Set up autopay if you like.', state: 'todo' },
                  ]}
                />
                <BbpsNote className="mt-5" />
              </Card>
            </>
          }
        />
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">{actions}</div>
    </>
  );
}

export function AddBillerSkeleton() {
  return (
    <div className="container-edge pt-16 lg:pt-28">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-10 w-80 max-w-full" />
      <div className="mt-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-[14px]" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="mt-6 h-12 w-full" />
          <Skeleton className="mt-5 h-12 w-full" />
        </Card>
      </div>
    </div>
  );
}
