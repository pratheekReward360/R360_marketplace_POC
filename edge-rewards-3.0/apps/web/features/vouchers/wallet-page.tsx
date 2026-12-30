'use client';

import Link from 'next/link';
import { useDeferredValue } from 'react';
import { motion } from 'motion/react';
import { Gift, Plus, Search, Ticket, X } from 'lucide-react';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { vouchers } from '@edge/api';
import { fmtDate, fmtDayMonth, fmtINR } from '@edge/core';
import { useApi } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Tabs, TextField } from '@/components/ui';
import { BrandCardArt, BrandThumb } from './art';

type Code = vouchers.VoucherCode;
const TABS = ['active', 'gifted', 'used', 'expired'] as const;
type Tab = (typeof TABS)[number];

export function WalletPage() {
  const [f, setF] = useQueryStates({ tab: parseAsStringLiteral(TABS).withDefault('active'), q: parseAsString.withDefault('') }, { history: 'replace' });
  const q = useDeferredValue(f.q.trim());
  const list = useApi(vouchers.listWallet, { query: { tab: f.tab, q: q || undefined } }, { placeholderData: (p) => p });
  const d = list.data;
  const counts = d?.counts;

  return (
    <>
      <PageHeader
        back={{ href: '/vouchers', label: 'Vouchers' }}
        eyebrow="Gift cards & vouchers"
        lead="My "
        accent="vouchers"
        sub={
          d ? (
            d.counts.active ? (
              <>
                <span className="t-num font-bold text-ink">{fmtINR(d.activeBalanceInr)}</span> to spend across {d.counts.active} voucher{d.counts.active > 1 ? 's' : ''}
              </>
            ) : (
              'Nothing to spend right now'
            )
          ) : (
            '\u00a0'
          )
        }
        phoneActions={[{ icon: <Plus />, label: 'Buy a voucher', href: '/vouchers' }]}
        actions={
          <Button href="/vouchers" variant="secondary" leading={<Plus className="size-[18px]" />}>
            Buy a voucher
          </Button>
        }
      />
      <div className="container-edge pb-16">
        <div className="flex flex-col-reverse gap-4 lg:flex-row lg:items-end lg:justify-between">
          <Tabs
            className="lg:flex-1"
            value={f.tab}
            onChange={(t) => setF({ tab: t === 'active' ? null : t })}
            tabs={[
              { value: 'active', label: 'Active', count: counts?.active },
              { value: 'gifted', label: 'Gifted', count: counts?.gifted },
              { value: 'used', label: 'Used', count: counts?.used },
              { value: 'expired', label: 'Expired', count: counts?.expired },
            ]}
          />
          <TextField
            aria-label="Search my vouchers"
            placeholder="Search by brand or code"
            value={f.q}
            onChange={(e) => setF({ q: e.target.value || null })}
            leading={<Search className="size-5" />}
            trailing={
              f.q ? (
                <button type="button" aria-label="Clear search" onClick={() => setF({ q: null })} className="tap-target grid size-8 place-items-center rounded-full text-ink-3 hover:bg-ink/5">
                  <X className="size-4" />
                </button>
              ) : undefined
            }
            className="lg:w-[340px]"
          />
        </div>

        <div className="mt-6">
          {list.error ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : !d ? (
            <WalletGridSkeleton />
          ) : d.items.length === 0 ? (
            <Empty tab={f.tab} q={q} onClear={() => setF({ q: null })} />
          ) : (
            <div className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
              {/* web: a wallet of cards */}
              <div className="hidden gap-5 md:grid md:grid-cols-2 lg:grid-cols-3">
                {d.items.map((c, i) => (
                  <motion.div key={c.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.035 }}>
                    <WalletCard c={c} />
                  </motion.div>
                ))}
              </div>
              {/* phone: a compact list */}
              <Card className="divide-y divide-line overflow-hidden md:hidden">
                {d.items.map((c) => (
                  <WalletRow key={c.id} c={c} />
                ))}
              </Card>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export const artAmount = (c: Code) => (c.source === 'gift_sent' || c.status === 'used' ? c.inr : c.balanceInr);
export const artLabel = (c: Code) => (c.source === 'gift_sent' ? 'Gift' : c.status === 'used' ? 'Used' : c.status === 'expired' ? 'Expired' : 'Balance');

function useDaysLeft(iso: string) {
  const today = useClientValue(() => new Date());
  if (!today) return null;
  const end = new Date(iso + 'T23:59:59');
  return Math.ceil((end.getTime() - today.getTime()) / 86_400_000);
}

function Meta({ c }: { c: Code }) {
  const days = useDaysLeft(c.expiresOn);
  if (c.source === 'gift_sent') {
    const g = c.gift!;
    return <>{g.state === 'scheduled' ? `To ${g.recipientName} · sends ${fmtDayMonth(g.sendOn!)}` : `Sent to ${g.recipientName} · ${fmtDayMonth(c.issuedAt)}`}</>;
  }
  if (c.status === 'used') return <>Used {c.usedAt ? `on ${fmtDayMonth(c.usedAt)}` : ''}</>;
  if (c.status === 'expired') return <>Expired on {fmtDayMonth(c.expiresOn)}</>;
  if (days !== null && days <= 30) return <span className="font-semibold text-warning">Expires in {days} day{days === 1 ? '' : 's'}</span>;
  return <>Valid till {fmtDate(c.expiresOn)}</>;
}

function Tag({ c }: { c: Code }) {
  if (c.source === 'gift_received' && c.status === 'active') return <Badge icon={<Gift className="size-3" />}>From {c.gift?.fromName}</Badge>;
  if (c.source === 'bought' && c.status === 'active' && !c.revealed) return <Badge>New</Badge>;
  if (c.source === 'gift_sent') return <Badge tone={c.gift?.state === 'scheduled' ? 'brand' : 'success'}>{c.gift?.state === 'scheduled' ? 'Scheduled' : 'Delivered'}</Badge>;
  return null;
}

function WalletCard({ c }: { c: Code }) {
  const dim = c.status !== 'active' && c.source !== 'gift_sent';
  return (
    <Link href={`/vouchers/wallet/${c.id}`} transitionTypes={['nav-forward']} className="group block">
      <div className={cn('transition duration-200 group-hover:-translate-y-1', dim && 'opacity-60 grayscale')}>
        <BrandCardArt brand={c.brand} amount={artAmount(c)} label={artLabel(c)} />
      </div>
      <div className="mt-3 flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <p className="truncate t-body font-bold text-ink">{c.brand.name}</p>
          <p className="t-body-s text-ink-2">
            <Meta c={c} />
          </p>
        </div>
        <Tag c={c} />
      </div>
    </Link>
  );
}

function WalletRow({ c }: { c: Code }) {
  const dim = c.status !== 'active' && c.source !== 'gift_sent';
  return (
    <Link href={`/vouchers/wallet/${c.id}`} transitionTypes={['nav-forward']} className="flex min-h-[76px] items-center gap-3.5 px-4 py-3 transition-colors active:bg-canvas">
      <BrandThumb brand={c.brand} width={68} className={cn(dim && 'opacity-60 grayscale')} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate t-body font-bold text-ink">{c.brand.name}</p>
          <Tag c={c} />
        </div>
        <p className="truncate t-body-s text-ink-2">
          <Meta c={c} />
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className={cn('t-num t-body font-bold', dim ? 'text-ink-3' : 'text-ink')}>{fmtINR(c.source === 'gift_sent' ? c.inr : c.balanceInr)}</p>
        {c.source !== 'gift_sent' && c.balanceInr !== c.inr && <p className="t-num t-micro text-ink-3">of {fmtINR(c.inr)}</p>}
      </div>
    </Link>
  );
}

function Empty({ tab, q, onClear }: { tab: Tab; q: string; onClear: () => void }) {
  if (q) return <EmptyState icon={<Search />} title={`Nothing matches “${q}”`} body="Try a brand name, or part of the code." action={<Button variant="secondary" onClick={onClear}>Clear search</Button>} />;
  const copy: Record<Tab, { title: string; body: string; cta?: { label: string; href: string } }> = {
    active: { title: 'No vouchers to use right now', body: 'Turn your points into an instant e-voucher from India’s favourite brands.', cta: { label: 'Browse vouchers', href: '/vouchers' } },
    gifted: { title: 'You haven’t sent a gift yet', body: 'Send a gift card by email or SMS — now, or on their big day.', cta: { label: 'Send a gift card', href: '/vouchers#brands' } },
    used: { title: 'Nothing used yet', body: 'When you mark a voucher as used, it moves here.' },
    expired: { title: 'No expired vouchers', body: 'Nice — you’ve used everything in time. We remind you a week before a voucher expires.' },
  };
  const x = copy[tab];
  return <EmptyState icon={tab === 'gifted' ? <Gift /> : <Ticket />} title={x.title} body={x.body} action={x.cta && <Button href={x.cta.href}>{x.cta.label}</Button>} />;
}

function WalletGridSkeleton() {
  return (
    <>
      <div className="hidden gap-5 md:grid md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[1.586] w-full rounded-xl" />
            <Skeleton className="mt-3 h-4 w-1/2" />
            <Skeleton className="mt-2 h-3.5 w-1/3" />
          </div>
        ))}
      </div>
      <Card className="divide-y divide-line md:hidden">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex items-center gap-3.5 px-4 py-3">
            <Skeleton className="h-[43px] w-[68px] rounded-[10px]" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}

export function WalletSkeleton() {
  return (
    <div className="container-edge py-6 lg:py-10">
      <Skeleton className="h-10 w-56" />
      <Skeleton className="mt-6 h-12 w-full" />
      <div className="mt-6">
        <WalletGridSkeleton />
      </div>
    </div>
  );
}
