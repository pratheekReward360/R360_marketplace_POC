'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Ban, Brain, Car, Coins, CreditCard, Gift, Lock, Moon, Plane, Repeat, ShieldCheck, Store, Ticket, TrendingDown, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { aha } from '@edge/api';
import { fmtNum } from '@edge/core';
import { apiKey, useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, Coin, ErrorState, IconButton, PageHeader, Segmented, Sheet, Skeleton, Slider, Switch, toast } from '@/components/ui';
import { nb } from './bits';
import { AhaWebBar } from './chrome';

const GROUP_ICON: Record<aha.Rule['group'], typeof Plane> = { travel: Plane, points: Coins, bills: CreditCard, safety: ShieldCheck };
/** One icon per rule, so rows in the same group don't repeat. Unknown ids fall back to the group icon. */
const RULE_ICON: Record<string, typeof Plane> = {
  'move-cabs': Car,
  'web-checkin': Ticket,
  'fare-alerts': TrendingDown,
  'expiring-points': Coins,
  'subs-with-points': Repeat,
  transfers: ArrowLeftRight,
  gifts: Gift,
  card: CreditCard,
  'non-refundable': Ban,
  'new-brand': Store,
};
const PER_ACTION = [0, 1000, 2000, 5000] as const;

const hour = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const ap = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 || 12;
  // Non-breaking space: "10 pm" never splits across lines.
  return m ? `${h12}:${String(m).padStart(2, '0')}\u00a0${ap}` : `${h12}\u00a0${ap}`;
};

/** /aha/settings — what AHA! may do on its own, spend limits, always-confirm rules, quiet hours, memory. */
export function AhaSettingsPage() {
  const { data, isPending, error, refetch } = useApi(aha.getSettings);
  const qc = useQueryClient();
  const key = apiKey(aha.getSettings);
  const quiet = useRef(false);
  const save = useApiMutation(aha.updateSettings, {
    onSuccess: (s) => {
      qc.setQueryData(key, s);
      if (quiet.current) {
        quiet.current = false;
        return;
      }
      toast.success('Saved. AHA! will follow this from now on.', { id: 'aha-settings' });
    },
    onError: (e) => {
      toast.error(e.message);
      void refetch();
    },
  });

  // Optimistic local copy; sliders save after a short pause.
  const [s, setS] = useState<aha.Settings | null>(null);
  useEffect(() => {
    if (data && !s) setS(data);
  }, [data, s]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commit = (next: aha.Settings, debounce = 0) => {
    setS(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save.mutate({ body: next }), debounce);
  };

  // Forgetting memories is easy to undo: a toast with Undo puts them back.
  const latest = useRef<aha.Settings | null>(null);
  useEffect(() => {
    latest.current = s;
  }, [s]);
  const [confirmForget, setConfirmForget] = useState(false);
  const forget = (facts: aha.Settings['memory']['facts'], message: string) => {
    const cur = latest.current;
    if (!cur) return;
    const before = cur.memory.facts;
    quiet.current = true;
    commit({ ...cur, memory: { ...cur.memory, facts } });
    toast(message, {
      id: 'aha-forget',
      action: {
        label: 'Undo',
        onClick: () => {
          const now = latest.current;
          if (now) commit({ ...now, memory: { ...now.memory, facts: before } });
        },
      },
    });
  };

  return (
    <div className="min-h-dvh bg-canvas">
      <AhaWebBar active="settings" />
      <PageHeader
        back={{ href: '/aha', label: 'AHA!' }}
        className="lg:[&>div>a:first-child]:!hidden"
        lead="What AHA! "
        accent="may do"
        phoneTitle="AHA! settings"
        sub="You’re in charge. AHA! acts on its own only where you allow it, and always within these limits."
      />
      <div className="container-edge pb-16">
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={() => refetch()} />
          </Card>
        ) : isPending || !s ? (
          <div className="space-y-5" aria-hidden>
            <Skeleton className="h-[300px] w-full rounded-lg lg:w-2/3" />
            <Skeleton className="h-[220px] w-full rounded-lg lg:w-2/3" />
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
            <div className="space-y-8">
              <Block title="On its own" sub="Things AHA! can do without asking. It always tells you afterwards.">
                <Card className="divide-y divide-line overflow-hidden">
                  {s.permissions.map((r) => (
                    <RuleRow key={r.id} rule={r} onChange={(on) => commit({ ...s, permissions: s.permissions.map((x) => (x.id === r.id ? { ...x, enabled: on } : x)) })} />
                  ))}
                </Card>
              </Block>

              <Block title="Spending limits" sub="The most AHA! may spend on its own. Above this, it asks first.">
                <Card className="divide-y divide-line">
                  <div className="p-4 lg:p-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="t-body font-bold text-ink">At a time</p>
                        <p className="t-body-s text-ink-2">Most points for one action without asking</p>
                      </div>
                      <p className="flex items-center gap-1.5 t-stat-s text-burgundy">
                        {s.limits.perActionPoints ? (
                          <>
                            <Coin size={20} />
                            <span className="t-num">{fmtNum(s.limits.perActionPoints)}</span>
                          </>
                        ) : (
                          'Ask first'
                        )}
                      </p>
                    </div>
                    <Segmented
                      className="mt-4 flex w-full"
                      value={String(s.limits.perActionPoints)}
                      onChange={(v) => {
                        const per = Number(v);
                        commit({ ...s, limits: { ...s.limits, perActionPoints: per, monthlyPoints: Math.max(s.limits.monthlyPoints, per) } });
                      }}
                      options={PER_ACTION.map((v) => ({ value: String(v), label: <span className="whitespace-nowrap">{v ? fmtNum(v) : 'Ask first'}</span> }))}
                    />
                  </div>
                  <div className="p-4 lg:p-5">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="t-body font-bold text-ink">In a month</p>
                        <p className="t-body-s text-ink-2">Cap on everything AHA! spends on its own</p>
                      </div>
                      <p className="flex items-center gap-1.5 t-stat-s text-burgundy">
                        <Coin size={20} />
                        <span className="t-num">{fmtNum(s.limits.monthlyPoints)}</span>
                      </p>
                    </div>
                    <Slider
                      className="mt-4"
                      label="Monthly cap"
                      min={0}
                      max={20000}
                      step={1000}
                      value={s.limits.monthlyPoints}
                      onChange={(v) => commit({ ...s, limits: { ...s.limits, monthlyPoints: Math.max(v, s.limits.perActionPoints) } }, 500)}
                    />
                    <div className="mt-2 flex justify-between t-micro text-ink-3">
                      <span>0 pts</span>
                      <span>20,000 pts</span>
                    </div>
                    <p className="mt-3 t-caption text-ink-2">
                      {s.limits.usedThisMonth ? `AHA! has used ${fmtNum(s.limits.usedThisMonth)} of ${fmtNum(s.limits.monthlyPoints)} this month.` : 'AHA! hasn’t spent any points on its own this month.'}
                    </p>
                  </div>
                </Card>
              </Block>

              <Block title="Always ask me first" sub="Even inside your limits. Some of these can’t be turned off, to keep your account safe.">
                <Card className="divide-y divide-line overflow-hidden">
                  {s.confirmations.map((r) => (
                    <RuleRow key={r.id} rule={r} onChange={(on) => commit({ ...s, confirmations: s.confirmations.map((x) => (x.id === r.id ? { ...x, enabled: on } : x)) })} />
                  ))}
                </Card>
              </Block>

              <Block title="Quiet hours" sub="No pings while you sleep. AHA! still acts within your rules and leaves you a note.">
                <Card>
                  <Row
                    icon={<Moon className="size-5" />}
                    title={`${hour(s.quietHours.from)} to ${hour(s.quietHours.to)}`}
                    body="Urgent travel changes, like a cancelled flight, still come through."
                    control={<Switch checked={s.quietHours.enabled} onChange={(on) => commit({ ...s, quietHours: { ...s.quietHours, enabled: on } })} label="Quiet hours" />}
                  />
                </Card>
              </Block>

              <Block title="What AHA! remembers" sub="Things you’ve told AHA!, used to personalise plans. Remove anything, any time.">
                <Card className="divide-y divide-line overflow-hidden">
                  <Row
                    icon={<Brain className="size-5" />}
                    title="Use what I’ve told you"
                    body={s.memory.enabled ? 'On. AHA! uses these when it plans for you.' : 'Off. AHA! starts fresh in every chat.'}
                    control={<Switch checked={s.memory.enabled} onChange={(on) => commit({ ...s, memory: { ...s.memory, enabled: on } })} label="Use what I’ve told you" />}
                  />
                  {s.memory.facts.length ? (
                    <ul className={cn('divide-y divide-line', !s.memory.enabled && 'opacity-50')}>
                      {s.memory.facts.map((f) => (
                        <li key={f.id} className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2 sm:pl-[72px] lg:pl-[76px]">
                          <span className="min-w-0 flex-1 t-body-s text-ink">{nb(f.text)}</span>
                          <IconButton label={`Forget: ${f.text}`} onClick={() => forget(s.memory.facts.filter((x) => x.id !== f.id), `Forgot “${f.text}”`)}>
                            <X className="size-4" />
                          </IconButton>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="py-4 pl-4 pr-4 t-body-s text-ink-3 sm:pl-[72px] lg:pl-[76px]">Nothing saved yet. AHA! learns as you chat, if you let it.</p>
                  )}
                  {s.memory.facts.length > 0 && (
                    <div className="flex justify-end px-4 py-3">
                      <Button variant="danger" size="sm" onClick={() => setConfirmForget(true)}>
                        Forget everything
                      </Button>
                    </div>
                  )}
                </Card>
              </Block>
            </div>

            <aside className="mt-8 lg:sticky lg:top-[100px] lg:mt-0">
              <PlainWords s={s} saving={save.isPending} />
            </aside>
            <ForgetSheet
              open={confirmForget}
              count={s.memory.facts.length}
              onClose={() => setConfirmForget(false)}
              onConfirm={() => {
                setConfirmForget(false);
                forget([], 'AHA! forgot everything you told it');
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function ForgetSheet({ open, count, onClose, onConfirm }: { open: boolean; count: number; onClose: () => void; onConfirm: () => void }) {
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => !v && onClose()}
      size="sm"
      title={`Forget all ${count} ${count === 1 ? 'thing' : 'things'}?`}
      description="AHA! will stop using what you’ve told it, like your home airport and who you travel with. Plans will be less personal until it learns again."
      footer={
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Button variant="secondary" size="lg" full onClick={onClose}>
            Keep them
          </Button>
          <Button variant="destructive" size="lg" full onClick={onConfirm}>
            Forget everything
          </Button>
        </div>
      }
    >
      <p className="t-body-s text-ink-2">You can undo this for a few seconds afterwards.</p>
    </Sheet>
  );
}

function Block({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="t-h3 text-ink">{title}</h2>
      <p className="mb-3 mt-1 t-body-s text-ink-2">{sub}</p>
      {children}
    </section>
  );
}

function Row({ icon, title, body, control }: { icon: ReactNode; title: ReactNode; body: ReactNode; control: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5 px-4 py-4 lg:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy max-sm:hidden">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="t-body font-bold text-ink text-balance">{title}</p>
        <p className="t-body-s text-ink-2 text-pretty">{body}</p>
      </div>
      <div className="shrink-0 pt-1">{control}</div>
    </div>
  );
}

function RuleRow({ rule: r, onChange }: { rule: aha.Rule; onChange: (on: boolean) => void }) {
  const I = RULE_ICON[r.id] ?? GROUP_ICON[r.group];
  return (
    <Row
      icon={<I className="size-5" />}
      title={nb(r.title)}
      body={nb(r.body)}
      control={
        r.locked ? (
          <span className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap t-caption font-bold text-ink-2">
            <Lock className="size-4 text-burgundy" /> Always on
          </span>
        ) : (
          <Switch checked={r.enabled} onChange={onChange} label={r.title} />
        )
      }
    />
  );
}

/** The rules, read back as one paragraph — so the customer knows exactly what they’ve allowed. */
function PlainWords({ s, saving }: { s: aha.Settings; saving: boolean }) {
  const on = s.permissions.filter((p) => p.enabled).map((p) => p.title.charAt(0).toLowerCase() + p.title.slice(1));
  const asks = s.confirmations.filter((p) => p.enabled).length;
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  return (
    <div className="rounded-xl bg-lavender p-5 ring-1 ring-inset ring-lavender-strong lg:p-6">
      <p className="flex items-center justify-between t-eyebrow text-burgundy">
        In plain words
        <span className="t-caption font-semibold normal-case tracking-normal text-ink-3">{saving ? 'Saving…' : 'Saved'}</span>
      </p>
      <p className="mt-3 t-body text-ink">
        {on.length ? <>On its own, AHA! can {list(on)}.</> : <>AHA! won’t do anything on its own. It asks you every time.</>}{' '}
        {s.limits.perActionPoints > 0 ? (
          <>
            It can spend up to <b className="font-bold">{fmtNum(s.limits.perActionPoints)}{'\u00a0'}points</b> at a time and <b className="font-bold">{fmtNum(s.limits.monthlyPoints)}</b> a{'\u00a0'}month.
          </>
        ) : (
          <>It won’t spend any points without asking.</>
        )}{' '}
        It always asks first in {asks} {asks === 1 ? 'situation' : 'situations'}, including transfers, gifts and anything on your card.
        {s.quietHours.enabled ? ` Quiet from ${hour(s.quietHours.from)} to ${hour(s.quietHours.to)}.` : ''}
      </p>
      <div className="mt-5 flex items-start gap-3 border-t border-lavender-strong pt-4">
        <ShieldCheck className="mt-px size-5 shrink-0 text-burgundy" />
        <p className="t-caption text-ink-2">AHA! never sees your card number or OTPs. Payments always finish on Axis{'\u00a0'}Bank’s secure screens.</p>
      </div>
    </div>
  );
}
