'use client';

import { useRouter } from 'next/navigation';
import { use, useEffect, useState, ViewTransition } from 'react';
import { motion } from 'motion/react';
import { Accordion } from 'radix-ui';
import { ArrowRight, CalendarClock, ChevronDown, Gift, Globe, SearchX, Store, User, Zap } from 'lucide-react';
import { parseAsInteger, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { isApiError, vouchers } from '@edge/api';
import { fmtINR, fmtNum, nb } from '@edge/core';
import { useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Button, Card, Coin, Divider, EmptyState, ErrorState, KV, PageHeader, QtyStepper, RadioCards, Section, SectionHeader, Skeleton, Tabs, toast } from '@/components/ui';
import { BrandCardArt, BrandThumb, PtsTotal } from './art';
import { BrandGrid } from './brand-grid';
import { clampQty, pickAmount, useBrand, useWalletAfterHydration } from './use-brand';

type Detail = vouchers.VoucherBrandDetail;
const FOR = ['self', 'gift'] as const;

export const validityLabel = (months: number) => (months >= 12 ? `${months / 12} year${months > 12 ? 's' : ''}` : `${months} months`);

export function BrandPage({ params }: { params: Promise<{ brand: string }> }) {
  const { brand: id } = use(params);
  const router = useRouter();
  const { data: b, head, error, refetch } = useBrand(id);
  const { data: w } = useWalletAfterHydration();
  const [sel, setSel] = useQueryStates({ amt: parseAsInteger, qty: parseAsInteger.withDefault(1), for: parseAsStringLiteral(FOR).withDefault('self') }, { history: 'replace' });
  const amount = pickAmount(b, sel.amt);
  const qty = clampQty(sel.qty);
  const total = (amount ?? 0) * qty * 5;
  const balance = w?.points ?? 0;
  const short = w ? Math.max(0, total - balance) : 0;

  const draft = useApiMutation(vouchers.createDraft, { onError: (e) => toast.error(e.message) });
  const giftHref = b && amount ? `/vouchers/${b.id}/gift?amt=${amount}&qty=${qty}` : null;
  useEffect(() => {
    if (sel.for === 'gift' && giftHref) router.prefetch(giftHref);
  }, [sel.for, giftHref, router]);
  const go = async () => {
    if (!b || !amount) return;
    if (sel.for === 'gift') {
      router.push(giftHref!, { transitionTypes: ['nav-forward'] } as never);
      return;
    }
    const d = await draft.mutateAsync({ body: { brandId: b.id, inr: amount, qty, gift: null } }).catch(() => null);
    if (d) router.push(`/vouchers/${b.id}/pay?draft=${d.id}`, { transitionTypes: ['nav-forward'] } as never);
  };

  if (error) {
    if (isApiError(error) && error.status === 404)
      return (
        <>
          <PageHeader back={{ href: '/vouchers', label: 'Vouchers' }} eyebrow="Gift cards & vouchers" lead="Gift " accent="cards" />
          <EmptyState icon={<SearchX />} title="We couldn’t find that brand" body="It may have left the catalogue. Browse every brand with instant delivery." action={<Button href="/vouchers">Browse vouchers</Button>} />
        </>
      );
    return (
      <>
        <PageHeader back={{ href: '/vouchers', label: 'Vouchers' }} eyebrow="Gift cards & vouchers" lead="E-" accent="voucher" />
        <ErrorState error={error} onRetry={() => refetch()} />
      </>
    );
  }

  const cta = sel.for === 'gift' ? 'Add gift details' : 'Continue to pay';

  return (
    <>
      <PageHeader
        back={{ href: '/vouchers', label: 'Vouchers' }}
        eyebrow={b ? `Gift cards · ${b.categoryTitle}` : 'Gift cards & vouchers'}
        lead={head ? `${head.name} ` : ''}
        accent="e-voucher"
        phoneTitle={head ? `${head.name} e-voucher` : 'E-voucher'}
        sub={head?.tagline}
      />
      <div className={cn('container-edge lg:pb-16', b?.similar.length ? 'pb-10' : 'pb-36')}>
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex flex-col gap-7 md:grid md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-start md:gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-8">
            {/* column 1: art + how to use */}
            <div className="contents md:block md:space-y-6">
              <div className="order-1">
                {head ? (
                  <ViewTransition name={`voucher-${head.id}`} share="morph" default="none">
                    <BrandCardArt brand={head} amount={amount} />
                  </ViewTransition>
                ) : (
                  <Skeleton className="aspect-[1.586] w-full rounded-xl" />
                )}
                {b ? <Facts b={b} /> : <Skeleton className="mt-4 h-5 w-3/4" />}
              </div>
              <div className="order-3">{b ? <HowToUse b={b} /> : <Skeleton className="h-56 w-full rounded-lg" />}</div>
            </div>

            {/* column 2: choices + terms */}
            <div className="contents md:block md:space-y-6">
              <div className="order-2 space-y-7">
                {b && amount ? (
                  <>
                    <AmountPicker b={b} value={amount} balance={w ? balance : null} onChange={(v) => setSel({ amt: v })} />
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <h2 className="t-h4 text-ink">How many?</h2>
                        <p className="t-caption text-ink-3">Up to {b.maxQty} of one amount. Each gets its own code.</p>
                      </div>
                      <QtyStepper value={qty} min={1} max={b.maxQty} onChange={(v) => setSel({ qty: v === 1 ? null : v })} />
                    </div>
                    <div>
                      <h2 className="mb-3 t-h4 text-ink">Who is it for?</h2>
                      <RadioCards
                        cols={2}
                        value={sel.for}
                        onChange={(v) => setSel({ for: v === 'self' ? null : v })}
                        options={[
                          { value: 'self', label: <span className="inline-flex items-center gap-1.5"><User className="size-4 text-burgundy" /> For me</span>, sub: 'In My vouchers, instantly' },
                          { value: 'gift', label: <span className="inline-flex items-center gap-1.5"><Gift className="size-4 text-burgundy" /> As a gift</span>, sub: 'Email or SMS, now or later' },
                        ]}
                      />
                    </div>
                  </>
                ) : (
                  <ChoicesSkeleton />
                )}
              </div>
              <div className="order-4">{b && <Terms b={b} />}</div>
            </div>
          </div>

          <aside className="max-lg:hidden">
            <div className="sticky top-[136px] space-y-4">
              <Summary b={b} amount={amount} qty={qty} total={total} balance={w ? balance : null} short={short} cta={cta} busy={draft.isPending} onGo={go} />
            </div>
          </aside>
        </div>
      </div>

      {b && b.similar.length > 0 && (
        <Section tone="white" className="max-lg:pb-36">
          <SectionHeader size="h2" lead="More in " accent={b.categoryTitle.toLowerCase().replace('&', 'and')} />
          <BrandGrid brands={b.similar.slice(0, 5)} className="[&>*:nth-child(n+5)]:max-lg:hidden" />
        </Section>
      )}

      {/* phone: total + continue */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <PtsTotal value={total} />
            <p className={cn('truncate t-caption', short ? 'text-warning' : 'text-ink-3')}>
              {!w ? ' ' : short ? `${fmtNum(short)} pts short · pay the rest by card` : `${fmtNum(balance - total)} pts left after this`}
            </p>
          </div>
          <Button size="lg" onClick={go} loading={draft.isPending} disabled={!b || !amount} trailing={<ArrowRight className="size-5" />}>
            {sel.for === 'gift' ? 'Gift details' : 'Continue'}
          </Button>
        </div>
      </div>
    </>
  );
}

/* ---------------- Pieces ---------------- */

function Facts({ b }: { b: Detail }) {
  const where = b.mode === 'both' ? 'Online and in-store' : b.mode === 'online' ? 'Online' : 'In-store';
  const WhereIcon = b.mode === 'instore' ? Store : Globe;
  return (
    <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 t-body-s text-ink-2">
      <li className="inline-flex items-center gap-1.5">
        <Zap className="size-4 text-burgundy" /> Instant e-voucher
      </li>
      <li className="inline-flex items-center gap-1.5">
        <WhereIcon className="size-4 text-burgundy" /> {where}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <CalendarClock className="size-4 text-burgundy" /> Valid {validityLabel(b.validityMonths)}
      </li>
    </ul>
  );
}

/** Amount tiles: one left-aligned 3-column grid for every brand, so columns line up row to row. */
const amountGrid = (n: number) => (n === 2 ? 'grid grid-cols-2' : 'grid grid-cols-3');

function AmountPicker({ b, value, balance, onChange }: { b: Detail; value: number; balance: number | null; onChange: (v: number) => void }) {
  return (
    <div>
      <h2 className="mb-3 t-h4 text-ink">Choose an amount</h2>
      <div className={cn('gap-2.5', amountGrid(b.denominations.length))} role="radiogroup" aria-label="Voucher amount">
        {b.denominations.map((d) => {
          const on = d.inr === value;
          const over = balance !== null && d.price.points > balance;
          return (
            <button
              key={d.inr}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(d.inr)}
              className={cn(
                'relative flex h-[84px] flex-col items-center justify-center rounded-lg transition active:scale-[.97]',
                on ? 'bg-blush/50 ring-2 ring-inset ring-burgundy' : 'bg-white ring-1 ring-inset ring-line hover:ring-line-strong',
              )}
            >
              <span className={cn('t-num t-h4', on ? 'text-burgundy' : 'text-ink')}>{fmtINR(d.inr)}</span>
              <span className="mt-0.5 inline-flex items-center gap-1 t-micro text-ink-3">
                <Coin size={12} />
                <span className="t-num">{fmtNum(d.price.points)}</span>
                {over && <span className="sr-only">(more than your balance)</span>}
              </span>
              {d.popular && <span className="mt-1 t-micro font-bold text-burgundy">Popular</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ChoicesSkeleton() {
  return (
    <div className="space-y-7">
      <div>
        <Skeleton className="mb-3 h-5 w-40" />
        <div className="grid grid-cols-3 gap-2.5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[68px] rounded-lg" />
          ))}
        </div>
      </div>
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
      </div>
    </div>
  );
}

function Summary({ b, amount, qty, total, balance, short, cta, busy, onGo }: { b?: Detail; amount: number | null; qty: number; total: number; balance: number | null; short: number; cta: string; busy: boolean; onGo: () => void }) {
  if (!b || !amount)
    return (
      <Card className="space-y-3 p-5">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-14 w-full" />
      </Card>
    );
  return (
    <>
      <Card className="p-5">
        <p className="t-eyebrow text-ink-3">Summary</p>
        <div className="mt-3 flex items-center gap-3">
          <BrandThumb brand={b} width={76} />
          <div className="min-w-0 flex-1">
            <p className="t-body font-bold text-ink [overflow-wrap:anywhere]">{nb(b.name)}</p>
            <p className="t-num t-body-s text-ink-2">
              E-voucher · {fmtINR(amount)} × {qty}
            </p>
          </div>
        </div>
        <Divider className="my-4" />
        <KV label="Voucher value" value={fmtINR(amount * qty)} />
        <KV label="Points needed" value={`${fmtNum(total)} pts`} strong />
        <p className={cn('mt-1 text-right t-caption', short ? 'font-bold text-warning' : 'text-ink-3')}>
          {balance === null ? '\u00a0' : short ? `${fmtNum(short)} pts short · pay the rest by card` : `${fmtNum(balance - total)} pts left after this`}
        </p>
        <motion.div layout className="mt-4">
          <Button full size="lg" onClick={onGo} loading={busy} trailing={<ArrowRight className="size-5" />}>
            {cta}
          </Button>
        </motion.div>
        <p className="mt-3 text-center t-caption text-ink-3">Delivered instantly · Can’t be cancelled once issued</p>
      </Card>
      {short > 0 && <AhaTip>You’re {fmtNum(short)} points short. Use Points + Pay on the next step — the rest goes on your Axis card.</AhaTip>}
    </>
  );
}

function HowToUse({ b }: { b: Detail }) {
  const [mode, setMode] = useState<'online' | 'instore'>(b.howToUse[0]?.mode ?? 'online');
  const current = b.howToUse.find((h) => h.mode === mode) ?? b.howToUse[0];
  return (
    <Card className="p-5 lg:p-6">
      <h2 className="t-h4 text-ink">How to use</h2>
      {b.howToUse.length > 1 && (
        <Tabs
          className="mt-2"
          value={mode}
          onChange={setMode}
          tabs={[
            { value: 'online', label: 'Online' },
            { value: 'instore', label: 'In-store' },
          ]}
        />
      )}
      <ol className="mt-4 space-y-3.5">
        {current?.steps.map((s, i) => (
          <li key={s} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blush text-[12px] font-bold text-burgundy">{i + 1}</span>
            <span className="t-body-s text-ink">{s}</span>
          </li>
        ))}
      </ol>
      {(current?.mode === 'online' ? b.redeem.online?.label : b.redeem.instore?.label) && (
        <p className="mt-4 rounded-md bg-canvas px-3 py-2.5 t-caption text-ink-2">
          {current?.mode === 'online' ? `Use it on ${b.redeem.online!.label}.` : `Accepted at ${b.redeem.instore!.label}.`}
        </p>
      )}
    </Card>
  );
}

function Terms({ b }: { b: Detail }) {
  const items = [
    { id: 'validity', title: 'Validity', body: [`Valid for ${validityLabel(b.validityMonths)} from the day it’s issued.`, b.partialUse ? 'Use it more than once — the balance stays on the voucher.' : 'Single use: the full value goes on one bill.'] },
    { id: 'terms', title: 'Terms and conditions', body: b.terms },
    { id: 'about', title: `About ${b.name}`, body: [b.about] },
  ];
  return (
    <Card className="overflow-hidden">
      <style>{'@keyframes vo-acc-down{from{height:0}to{height:var(--radix-accordion-content-height)}}@keyframes vo-acc-up{from{height:var(--radix-accordion-content-height)}to{height:0}}'}</style>
      <Accordion.Root type="single" collapsible defaultValue="validity" className="divide-y divide-line">
        {items.map((it) => (
          <Accordion.Item key={it.id} value={it.id}>
            <Accordion.Header>
              <Accordion.Trigger className="group flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left t-body font-bold text-ink transition hover:bg-canvas/60">
                {it.title}
                <ChevronDown className="size-5 shrink-0 text-ink-3 transition-transform duration-200 group-data-[state=open]:rotate-180" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content className="overflow-hidden data-[state=closed]:animate-[vo-acc-up_200ms_ease-out] data-[state=open]:animate-[vo-acc-down_220ms_ease-out]">
              <ul className="space-y-2 px-5 pb-5">
                {it.body.map((t) => (
                  <li key={t} className="flex gap-2.5 t-body-s text-ink-2">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-line-strong" />
                    {t}
                  </li>
                ))}
              </ul>
            </Accordion.Content>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </Card>
  );
}

export function BrandSkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-64" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[400px_1fr_380px]">
        <Skeleton className="aspect-[1.586] w-full rounded-xl" />
        <ChoicesSkeleton />
        <Skeleton className="h-72 rounded-lg max-lg:hidden" />
      </div>
    </div>
  );
}
