'use client';

import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'motion/react';
import { ArrowRight, Check, Eye, Moon, Settings } from 'lucide-react';
import { aha } from '@edge/api';
import { fmtDay, fmtTime } from '@edge/core';
import { apiKey, useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { AhaTip, Badge, BrandLogo, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton, Switch, toast } from '@/components/ui';
import { AhaIconTile, MiniOrb, nb } from './bits';
import { AhaWebBar } from './chrome';

type WatchData = { items: aha.WatchItem[]; alerts: aha.WatchAlert[]; stats: { watching: number; acted: number; alerts: number } };

const KIND: Record<aha.WatchAlert['kind'], { label: string; tone: 'success' | 'neutral' | 'brand' }> = {
  acted: { label: 'AHA! acted', tone: 'success' },
  heads_up: { label: 'Heads-up', tone: 'neutral' },
  needs_you: { label: 'Needs you', tone: 'brand' },
};

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const stamp = (iso: string) => `${fmtDay(iso)} · ${fmtTime(iso)}`;

function Visual({ logo, icon, name, size = 44 }: { logo: string | null; icon: string | null; name: string; size?: number }) {
  return logo ? <BrandLogo src={logo} name={name} size={size} /> : <AhaIconTile name={icon} size={size} />;
}

/** /aha/watch — what AHA! is tracking, and what it did ("while you slept"). */
export function AhaWatchPage() {
  const { data, isPending, error, refetch } = useApi(aha.listWatch);
  const hero = data?.alerts.find((a) => a.kind === 'acted' && a.overnight) ?? data?.alerts.find((a) => a.kind === 'acted');
  const log = (data?.alerts ?? []).filter((a) => a !== hero);

  return (
    <div className="min-h-dvh bg-canvas">
      <AhaWebBar active="watch" />
      <PageHeader
        back={{ href: '/aha', label: 'AHA!' }}
        className="lg:[&>div>a:first-child]:!hidden"
        lead="AHA! is "
        accent="watching"
        phoneTitle="AHA! is watching"
        sub="Trips, renewals, expiring points and price alerts. AHA! acts only within your limits and always tells you what it did."
        phoneActions={[{ icon: <Settings />, label: 'What AHA! may do', href: '/aha/settings' }]}
      />
      <div className="container-edge pb-16">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={() => refetch()} />
          </Card>
        ) : isPending ? (
          <WatchSkeleton />
        ) : (
          <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8">
            <div className="contents lg:block lg:space-y-10">
              {hero && <WhileYouSlept alert={hero} />}
              <section className="order-3">
                <div className="mb-4 flex items-end justify-between gap-4">
                  <h2 className="t-h3 text-ink">Alerts log</h2>
                  <p className="t-caption text-ink-3">
                    {plural(data.stats.alerts, 'alert')} · AHA! stepped in {data.stats.acted === 1 ? 'once' : data.stats.acted === 2 ? 'twice' : `${data.stats.acted} times`}
                  </p>
                </div>
                {log.length ? (
                  <Card className="divide-y divide-line overflow-hidden">
                    {log.map((a, i) => (
                      <motion.div key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                        <AlertRow alert={a} />
                      </motion.div>
                    ))}
                  </Card>
                ) : (
                  <Card>
                    <EmptyState icon={<Eye />} title="No alerts yet" body="When something changes on a trip, a renewal or your points, it shows up here." />
                  </Card>
                )}
              </section>
            </div>
            <aside className="order-2 space-y-5 lg:sticky lg:top-[100px]">
              <Tracking items={data.items} />
              <AhaTip>Only acts where you allow it, and always tells you what it did.</AhaTip>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}

function WhileYouSlept({ alert: a }: { alert: aha.WatchAlert }) {
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="order-1 overflow-hidden rounded-xl bg-lavender ring-1 ring-inset ring-lavender-strong">
      <div className="p-5 lg:p-7">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 t-eyebrow text-burgundy">
              <Moon className="size-3.5" /> {a.overnight ? 'While you slept' : 'AHA! stepped in'} <span className="t-num font-semibold normal-case tracking-normal text-ink-3">{stamp(a.at)}</span>
            </p>
            <h2 className="mt-3 t-h3 text-ink text-balance">{nb(a.title)}</h2>
            <p className="mt-2 max-w-[620px] t-body text-ink-2 text-balance">{nb(a.body)}</p>
          </div>
          <div className="relative shrink-0">
            <Visual logo={a.logo} icon={a.icon} name={a.title} size={52} />
            <span className="absolute -bottom-2 -right-2 rounded-full ring-4 ring-lavender">
              <MiniOrb size={26} />
            </span>
          </div>
        </div>
        {a.did.length > 0 && (
          <div className="mt-6 border-t border-lavender-strong pt-5">
            <p className="mb-3 t-eyebrow text-ink-3">What I did</p>
            <ol className="relative space-y-3">
              {a.did.map((d, i) => (
                <li key={i} className="relative flex items-start gap-3">
                  {i < a.did.length - 1 && <span className="absolute left-[9px] top-6 h-[calc(100%-8px)] w-0.5 bg-lavender-strong" />}
                  <span className="relative grid size-5 shrink-0 place-items-center rounded-full bg-burgundy text-white">
                    <Check className="size-3" strokeWidth={3.2} />
                  </span>
                  <span className="t-num w-12 shrink-0 pt-px t-body-s font-bold text-ink">{fmtTime(d.at)}</span>
                  <span className="min-w-0 flex-1 t-body-s text-ink-2">{nb(d.text)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {a.href && (
          <div className="mt-5">
            <Button href={a.href} transitionTypes={['nav-forward']} variant="primary" trailing={<ArrowRight className="size-4" />} className="max-sm:w-full">
              {a.cta ?? 'Open'}
            </Button>
          </div>
        )}
      </div>
    </motion.section>
  );
}

function AlertRow({ alert: a }: { alert: aha.WatchAlert }) {
  const k = KIND[a.kind];
  return (
    <div className="flex items-start gap-3.5 px-4 py-4 lg:px-5">
      <Visual logo={a.logo} icon={a.icon} name={a.title} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge tone={k.tone}>{k.label}</Badge>
          <span className="t-num t-caption text-ink-3">
            {a.overnight && <Moon className="-mt-0.5 mr-1 inline size-3.5" />}
            {stamp(a.at)}
          </span>
        </div>
        <p className="mt-1.5 t-body font-bold text-ink text-balance">{nb(a.title)}</p>
        <p className="t-body-s text-ink-2">{nb(a.body)}</p>
        {a.did.length > 0 && (
          <ul className="mt-2 space-y-1">
            {a.did.map((d, i) => (
              <li key={i} className="flex items-start gap-2 t-caption text-ink-2">
                <Check className="mt-0.5 size-3.5 shrink-0 text-burgundy" strokeWidth={3} />
                <span>
                  <span className="t-num font-bold text-ink">{fmtTime(d.at)}</span> {nb(d.text)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {a.href && a.cta && (
          <Link href={a.href} transitionTypes={['nav-forward']} className="tap-target group mt-2 inline-flex min-h-8 items-center gap-1 t-body-s font-bold text-burgundy">
            {a.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}

function Tracking({ items }: { items: aha.WatchItem[] }) {
  const qc = useQueryClient();
  const key = apiKey(aha.listWatch);
  const update = useApiMutation(aha.updateWatch, {
    onMutate: async (input) => {
      // EndpointInput currently resolves to {} for every endpoint (see report), so type the input here.
      const v = input as { params: { id: string }; body: { paused: boolean } };
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<WatchData>(key);
      qc.setQueryData<WatchData>(key, (d) => d && { ...d, items: d.items.map((i) => (i.id === v.params.id ? { ...i, paused: v.body.paused } : i)) });
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      const c = ctx as { prev?: WatchData } | undefined;
      if (c?.prev) qc.setQueryData(key, c.prev);
      toast.error('Couldn’t change that. Try again.');
    },
    onSuccess: (it) => toast(it.paused ? `Paused: ${it.title}` : `Watching again: ${it.title}`, { id: 'aha-watch' }),
    invalidates: [aha.listWatch],
  });
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="t-h3 text-ink">Tracking now</h2>
        <span className="t-caption text-ink-3">{items.filter((i) => !i.paused).length} active</span>
      </div>
      {items.length ? (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((it) => (
            <div key={it.id} className="flex items-center gap-3 px-4 py-3.5">
              <Link href={it.href} transitionTypes={['nav-forward']} className={cn('flex min-w-0 flex-1 items-start gap-3 transition-opacity', it.paused && 'opacity-60')}>
                <Visual logo={it.logo} icon={it.icon} name={it.title} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 t-body-s font-bold text-ink">
                    <span>{nb(it.title)}</span>
                    <Badge tone={it.paused ? 'neutral' : it.status.tone}>{it.paused ? 'Paused' : it.status.label}</Badge>
                  </span>
                  <span className="block t-caption text-ink-2 text-balance">{nb(it.subtitle)}</span>
                  <span className="mt-1 flex items-start gap-1.5 t-caption text-ink-3">
                    <Eye className="mt-0.5 size-3.5 shrink-0" /> <span className="text-balance">{nb(it.rule)}</span>
                  </span>
                </span>
              </Link>
              <Switch checked={!it.paused} onChange={(on) => update.mutate({ params: { id: it.id }, body: { paused: !on } })} label={`${it.paused ? 'Resume' : 'Pause'} watching ${it.title}`} />
            </div>
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState icon={<Eye />} title="Nothing to watch yet" body="Ask AHA! to watch fares, renewals or your next trip." action={<Button href="/aha?q=What%E2%80%99s%20happening%20with%20my%20trip%3F">Ask AHA!</Button>} />
        </Card>
      )}
    </section>
  );
}

/** Compact "AHA! is watching" card for side rails (History). */
export function WatchSnapshot() {
  const { data, isPending } = useApi(aha.listWatch);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <p className="t-eyebrow text-burgundy">AHA! is watching</p>
        <Link href="/aha/watch" transitionTypes={['nav-forward']} className="tap-target inline-flex items-center gap-1 t-caption font-bold text-burgundy hover:underline">
          See all <ArrowRight className="size-3.5" />
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {isPending
          ? [0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3 px-5 py-3">
                <Skeleton className="size-10 rounded-[12px]" />
                <Skeleton className="h-4 flex-1" />
              </li>
            ))
          : (data?.items ?? []).slice(0, 4).map((it) => (
              <li key={it.id}>
                <Link href={it.href} transitionTypes={['nav-forward']} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-canvas/70">
                  <Visual logo={it.logo} icon={it.icon} name={it.title} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate t-body-s font-bold text-ink">{it.title}</span>
                    <span className="block truncate t-caption text-ink-3">{it.paused ? 'Paused' : it.rule}</span>
                  </span>
                </Link>
              </li>
            ))}
      </ul>
    </Card>
  );
}

function WatchSkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8" aria-hidden>
      <div className="space-y-6">
        <Skeleton className="h-[340px] w-full rounded-xl" />
        <Skeleton className="h-[240px] w-full rounded-lg" />
      </div>
      <Skeleton className="mt-6 h-[420px] w-full rounded-lg lg:mt-0" />
    </div>
  );
}
