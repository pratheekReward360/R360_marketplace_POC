'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, History, Plane } from 'lucide-react';
import { parseAsString, useQueryState } from 'nuqs';
import { miles } from '@edge/api';
import { fmtDayMonth, fmtNum } from '@edge/core';
import { useApi, useWallet } from '@/lib/api';
import { AhaTip, AnimatedNumber, Badge, BrandLogo, Button, Card, Coin, Divider, ErrorState, KV, ListRow, PageHeader, Skeleton } from '@/components/ui';
import { NumberedSteps, SubHeader, nb, useMounted } from '@/features/deals/kit';
import { PartnerTile, partnerOut, ratioLabel, useMemberships, type Partner } from './kit';

export function MilesHub() {
  const { data, error, refetch } = useApi(miles.overview);
  const mounted = useMounted();
  const { data: wallet } = useWallet();
  const w = mounted ? wallet : undefined;
  const mem = useMemberships();
  const [sel, setSel] = useQueryState('partner', parseAsString.withOptions({ history: 'replace', scroll: false }));
  const router = useRouter();
  const partner = data?.partners.find((p) => p.id === sel) ?? null;
  const linked = partner ? mem.byPartner.get(partner.id) : undefined;
  const next = partner ? (linked ? `/miles/${partner.id}` : `/miles/${partner.id}/link`) : null;
  const go = () => next && router.push(next, { transitionTypes: ['nav-forward'] } as never);

  const airlines = data?.partners.filter((p) => p.kind === 'airline') ?? [];
  const hotels = data?.partners.filter((p) => p.kind === 'hotel') ?? [];

  return (
    <>
      <PageHeader
        eyebrow="EDGE REWARDS"
        lead="Points/Miles "
        accent="Transfer"
        phoneTitle="Points/Miles Transfer"
        sub={<span className="block max-w-[640px] text-pretty">Move EDGE Miles to 7 airline and hotel partners. Every partner is 1&nbsp;:&nbsp;2.</span>}
        actions={
          <Button href="/miles/transfers" variant="secondary" leading={<History className="size-[18px]" aria-hidden />}>
            Transfer history
          </Button>
        }
        phoneActions={[{ label: 'Transfer history', href: '/miles/transfers', icon: <History aria-hidden /> }]}
      />
      <div className={partner ? 'container-edge pb-[104px] lg:pb-16' : 'container-edge pb-10 lg:pb-16'}>
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
            <div className="min-w-0">
              <Balance milesBal={w?.miles} points={w?.points} limits={data?.limits} />

              <section className="mt-8 lg:mt-10">
                <SubHeader title="Airline and hotel partners" sub="Tap one to see what your miles are worth there" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4 xl:grid-cols-4">
                  {data ? (
                    <>
                      {[...airlines, ...hotels].map((p) => (
                        <PartnerTile key={p.id} p={p} linked={mem.byPartner.has(p.id)} selected={sel === p.id} onSelect={() => setSel(sel === p.id ? null : p.id)} />
                      ))}
                      <Link
                        href="/help/contact"
                        className="group flex flex-col items-start justify-center gap-1 rounded-lg border border-dashed border-line-strong p-3.5 transition hover:border-burgundy hover:bg-blush/40 lg:p-4"
                      >
                        <p className="t-body-s font-bold text-ink-2">More partners soon</p>
                        <p className="inline-flex items-center gap-1 t-caption font-bold text-burgundy">
                          Suggest a partner <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                        </p>
                      </Link>
                    </>
                  ) : (
                    Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[150px] rounded-lg" />)
                  )}
                </div>
              </section>

              {/* Phone: the selected partner, inline */}
              <AnimatePresence>
                {partner && (
                  <motion.div key={partner.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 lg:hidden">
                    <PartnerSummary p={partner} milesBal={w?.miles ?? 0} linked={linked?.memberNumber} />
                  </motion.div>
                )}
              </AnimatePresence>

              <Card className="mt-8 p-5 lg:mt-10 lg:p-7">
                <h2 className="mb-5 t-h3 text-ink">How it works</h2>
                <NumberedSteps
                  current={-1}
                  steps={[
                    { title: 'Pick a partner', body: 'Seven airlines and hotels. 1 EDGE Mile = 2 partner miles everywhere.' },
                    { title: 'Link your membership once', body: 'Your membership number and last name. We check the name matches.' },
                    { title: 'Confirm with OTP', body: 'Track it live. Most partners credit within 24 hours.' },
                  ]}
                />
              </Card>

              <section className="mt-8 lg:mt-10">
                <SubHeader title="Recent transfers" action={data?.recent.length ? { href: '/miles/transfers', label: 'All transfers' } : undefined} />
                <Card className="divide-y divide-line overflow-hidden">
                  {!data ? (
                    <Skeleton className="m-4 h-12" />
                  ) : data.recent.length ? (
                    data.recent.map((t) => (
                      <ListRow
                        key={t.id}
                        href={t.href}
                        leading={<BrandLogo src={t.partner.logo} name={t.partner.name} size={44} />}
                        title={nb(`${fmtNum(t.partnerMiles)} ${t.partner.unit}`)}
                        sub={`${fmtDayMonth(t.createdAt)} · ${fmtNum(t.miles)} EDGE Miles`}
                        trailing={<Badge tone={t.status.tone}>{t.status.label}</Badge>}
                      />
                    ))
                  ) : (
                    <ListRow leading={<Plane className="size-5 text-ink-3" aria-hidden />} title="No transfers yet" sub="Your transfers show up here with live status." />
                  )}
                </Card>
              </section>
            </div>

            {/* Web rail */}
            <aside className="hidden lg:sticky lg:top-[136px] lg:block">
              {partner ? (
                <PartnerSummary p={partner} milesBal={w?.miles ?? 0} linked={linked?.memberNumber} onContinue={go} />
              ) : (
                <Card className="overflow-hidden">
                  <div className="relative h-36">
                    <Image src="/EdgeRewards3.0/assets/photos/1436491865332-7a61a109cc05.jpg" alt="" fill sizes="380px" className="object-cover" />
                  </div>
                  <div className="p-6">
                    <p className="t-eyebrow text-ink-3">Your transfer</p>
                    <p className="mt-1 t-h4 text-ink">Pick a partner to start</p>
                    <p className="mt-1 t-body-s text-ink-2">
                      Your {fmtNum(w?.miles ?? 0)} EDGE Miles become {fmtNum((w?.miles ?? 0) * 2)} partner miles at any of them.
                    </p>
                    <div className="mt-4 flex -space-x-1.5">
                      {(data?.partners ?? []).map((p) => (
                        <span key={p.id} className="inline-flex rounded-[24%] ring-2 ring-white">
                          <BrandLogo src={p.logo} name={p.name} size={36} />
                        </span>
                      ))}
                    </div>
                  </div>
                </Card>
              )}
            </aside>
          </div>
        )}
      </div>

      {/* Phone: floating bar above the tab bar */}
      <AnimatePresence>
        {partner && (
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+18px)] z-40 lg:hidden">
            <div className="flex items-center gap-3 rounded-xl bg-white p-2.5 pl-3 shadow-overlay ring-1 ring-line">
              <BrandLogo src={partner.logo} name={partner.name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate t-body-s font-bold text-ink">{partner.programme}</p>
                <p className="truncate t-caption text-ink-3">{linked ? `Linked ${linked.memberNumber}` : 'Link once to transfer'}</p>
              </div>
              <Button onClick={go} trailing={<ArrowRight className="size-4" aria-hidden />}>
                {linked ? 'Continue' : 'Link'}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Balance({ milesBal, points, limits }: { milesBal?: number; points?: number; limits?: miles.Limits }) {
  const left = limits ? limits.yearlyCap - limits.usedThisYear : 0;
  const pct = limits ? Math.min(100, (limits.usedThisYear / limits.yearlyCap) * 100) : 0;
  return (
    <div className="relative overflow-hidden rounded-xl bg-[linear-gradient(125deg,#4A0A26_0%,#6E0F38_45%,#97144D_100%)] p-5 text-white shadow-raised lg:p-7">
      <div className="relative grid gap-5 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-6 xl:grid-cols-[1.15fr_1fr] xl:gap-8">
        <div>
          <p className="t-eyebrow text-white/75">EDGE Miles you can transfer</p>
          <p className="mt-1.5 t-stat-xl">{milesBal === undefined ? <span className="inline-block h-11 w-40 rounded-md bg-white/15" /> : <AnimatedNumber value={milesBal} />}</p>
          <p className="mt-2 t-body-s text-white/80">
            Up to <span className="font-bold text-white">{fmtNum((milesBal ?? 0) * 2)}</span> partner miles at 1 : 2
          </p>
        </div>
        <div className="border-t border-white/15 pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="t-body-s text-white/80">EDGE REWARD Points</span>
            <span className="inline-flex items-center gap-1.5 self-center t-body font-bold t-num">
              <Coin size={16} />
              {points === undefined ? '—' : fmtNum(points)}
            </span>
          </div>
          <div className="mt-4 flex items-baseline justify-between gap-3">
            <span className="t-body-s text-white/80">Yearly transfer limit</span>
            <span className="t-body font-bold t-num">{limits ? `${fmtNum(left)} left` : '—'}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
            <motion.div className="h-full rounded-full bg-white" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8 }} />
          </div>
          <p className="mt-2 t-caption text-white/70">{limits ? `${fmtNum(limits.usedThisYear)} of ${fmtNum(limits.yearlyCap)} used this year` : '\u00a0'}</p>
        </div>
      </div>
    </div>
  );
}

function PartnerSummary({ p, milesBal, linked, onContinue }: { p: Partner; milesBal: number; linked?: string; onContinue?: () => void }) {
  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="relative h-32 lg:h-36">
          <Image src={p.image} alt="" fill sizes="(min-width:1024px) 380px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(27_27_34/0)_40%,rgb(27_27_34/.45))]" />
          <span className="absolute bottom-3 left-4 rounded-[24%] bg-white p-[3px] shadow-card">
            <BrandLogo src={p.logo} name={p.name} size={44} />
          </span>
        </div>
        <div className="p-5 lg:p-6">
          <p className="t-h4 text-ink">{p.programme}</p>
          <p className="t-body-s text-ink-2">{p.about}</p>
          <p className="mt-4 t-caption text-ink-3">Your {fmtNum(milesBal)} EDGE Miles become</p>
          <p className="t-stat-l text-burgundy">
            <AnimatedNumber value={partnerOut(p, milesBal)} />
          </p>
          <p className="t-body-s font-semibold text-ink-2">{p.unit}</p>
          <Divider className="my-4" />
          <KV label="Ratio" value={`${ratioLabel(p)} · no fee`} />
          <KV label="Arrives" value={p.eta} />
          <KV label="Membership" value={linked ? <span className="font-bold text-success">Linked {linked}</span> : 'Not linked yet'} />
          {onContinue && (
            <Button size="lg" full className="mt-5" onClick={onContinue} trailing={<ArrowRight className="size-4" aria-hidden />}>
              {linked ? `Transfer to ${p.programme}` : `Link ${p.programme}`}
            </Button>
          )}
        </div>
      </Card>
      <AhaTip>{p.sweetSpot}.</AhaTip>
    </div>
  );
}
