'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Check, ChevronRight, FileText, Languages, Mail, MessageCircle, MessageSquare, RotateCcw, ShieldCheck, Sparkles, Wind } from 'lucide-react';
import { account, type Preferences } from '@edge/api';
import { useApi, useApiMutation } from '@/lib/api';
import { useHydrated } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Button, Card, ErrorState, Segmented, Sheet, Skeleton, Switch, toast } from '@/components/ui';
import { AccountLayout } from './layout';

const REDUCE_ID = 'edge-reduce-motion';
/** Session-wide override that mirrors the prefers-reduced-motion rules in globals.css. */
export function applyReduceMotion(on: boolean) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(REDUCE_ID);
  if (!on) return existing?.remove();
  if (existing) return;
  const s = document.createElement('style');
  s.id = REDUCE_ID;
  s.textContent = '*,*::before,*::after{animation-duration:.01ms!important;animation-delay:0s!important;transition-duration:.01ms!important}::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation-duration:0s!important}';
  document.head.appendChild(s);
}

export function PreferencesPage() {
  const { data, isPending, error, refetch } = useApi(account.getPreferences);
  const [p, setP] = useState<Preferences | null>(null);
  const [savedAt, setSavedAt] = useState(0);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [reset, setReset] = useState(false);
  const save = useApiMutation(account.updatePreferences, {
    invalidates: [account.getPreferences],
    onError: (e) => {
      setSavedAt(0);
      setSavedKey(null);
      toast.error(`Couldn’t save: ${e.message}`);
      if (data) setP(data);
    },
  });
  const demoReset = useApiMutation(account.resetDemo, {
    onSuccess: () => {
      try {
        // Only this app's keys: other apps on the same address keep theirs.
        for (const box of [localStorage, sessionStorage])
          Object.keys(box)
            .filter((k) => k.startsWith('edgestore.'))
            .forEach((k) => box.removeItem(k));
      } catch {}
      applyReduceMotion(false);
      // A full page load on purpose: it also drops everything this tab still holds in memory.
      window.location.assign(new URL('/EdgeStore/store', window.location.origin));
    },
    onError: (e) => toast.error(e.message),
  });

  const hydrated = useHydrated();
  if (hydrated && data && !p) setP(data);
  useEffect(() => {
    if (p) applyReduceMotion(p.reduceMotion);
  }, [p]);
  useEffect(() => {
    if (!savedAt) return;
    const t = setTimeout(() => (setSavedAt(0), setSavedKey(null)), 1800);
    return () => clearTimeout(t);
  }, [savedAt]);

  const change = (next: Preferences, key: string) => {
    setP(next);
    setSavedKey(key);
    setSavedAt(Date.now());
    save.mutate({ body: next });
  };
  const setN = (k: keyof Preferences['notifications'], v: boolean) => p && change({ ...p, notifications: { ...p.notifications, [k]: v } }, k);
  const saved = (k: string) => savedKey === k && savedAt > 0;

  return (
    <AccountLayout
      lead="Your "
      accent="preferences"
      phoneTitle="Preferences"
    >
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isPending || !p ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[300px] rounded-lg" />
          <Skeleton className="h-[200px] rounded-lg" />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Group title="Notifications" sub="Order updates and security alerts are always sent by SMS.">
            <Row saved={saved('push')} icon={Bell} title="Push notifications" sub="On this phone and browser" control={<Switch label="Push notifications" checked={p.notifications.push} onChange={(v) => setN('push', v)} />} />
            <Row saved={saved('sms')} icon={MessageSquare} title="SMS" sub="To +91 ••••• 43210" control={<Switch label="SMS" checked={p.notifications.sms} onChange={(v) => setN('sms', v)} />} />
            <Row saved={saved('email')} icon={Mail} title="Email" sub="To aarav.k•••@gmail.com" control={<Switch label="Email" checked={p.notifications.email} onChange={(v) => setN('email', v)} />} />
            <Row saved={saved('whatsapp')} icon={MessageCircle} title="WhatsApp" sub="Order updates and AHA! alerts" control={<Switch label="WhatsApp" checked={p.notifications.whatsapp} onChange={(v) => setN('whatsapp', v)} />} />
          </Group>

          <Group title="App">
            <Row
              saved={saved('language')}
              icon={Languages}
              title="Language"
              sub="Alerts and emails"
              control={
                <Segmented
                  size="sm"
                  options={[
                    { value: 'en', label: 'English' },
                    { value: 'hi', label: 'हिन्दी' },
                  ]}
                  value={p.language}
                  onChange={(v) => change({ ...p, language: v }, 'language')}
                />
              }
            />
            <Row saved={saved('motion')} icon={Wind} title="Reduce motion" sub="Fewer animations and page slides. Also follows your device setting." control={<Switch label="Reduce motion" checked={p.reduceMotion} onChange={(v) => change({ ...p, reduceMotion: v }, 'motion')} />} />
            <Row saved={saved('offers')} icon={Sparkles} title="Personalised offers" sub="Offers picked from your card spends" control={<Switch label="Personalised offers" checked={p.offers} onChange={(v) => change({ ...p, offers: v }, 'offers')} />} />
          </Group>

          <Group title="Privacy">
            <LinkRow href="/legal/privacy" icon={ShieldCheck} title="Privacy policy" sub="What we collect and why" />
            <LinkRow href="/legal/terms" icon={FileText} title="Terms and conditions" sub="The rules of EDGE REWARDS" />
          </Group>

          <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center lg:p-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-danger-soft text-danger">
              <RotateCcw className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-h4 text-ink">Reset demo data</p>
              <p className="mt-0.5 t-body-s text-ink-2">Puts points, orders and settings back to the start. Only for this demo.</p>
            </div>
            <Button variant="danger" onClick={() => setReset(true)}>
              Reset demo
            </Button>
          </Card>
        </div>
      )}

      <Sheet
        open={reset}
        onOpenChange={setReset}
        size="sm"
        title="Reset the demo?"
        description="Everything you did in this demo is cleared and the page reloads."
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setReset(false)}>
              Cancel
            </Button>
            <Button variant="destructive" className="flex-1" loading={demoReset.isPending} onClick={() => demoReset.mutate({})}>
              Reset and reload
            </Button>
          </div>
        }
      >
        <ul className="list-disc space-y-1 pl-5 t-body-s text-ink-2">
          <li>Points balance back to 48,250</li>
          <li>Orders and requests back to the samples</li>
          <li>Addresses and preferences back to the defaults</li>
        </ul>
      </Sheet>
    </AccountLayout>
  );
}

function Group({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="t-h3 text-ink">{title}</h2>
      {sub && <p className="mt-1 t-body-s text-ink-2">{sub}</p>}
      <Card className="mt-3 divide-y divide-line overflow-hidden">{children}</Card>
    </section>
  );
}

function Row({ icon: Icon, title, sub, control, saved }: { icon: typeof Bell; title: string; sub?: string; control: React.ReactNode; saved?: boolean }) {
  return (
    <div className="flex min-h-[72px] items-center gap-3.5 px-4 py-3 lg:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy">
        <Icon className="size-[19px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="t-body font-bold text-ink">{title}</p>
        {/* Phone: "Saved" cross-fades over the sub-line in the same grid cell, so the row keeps its height. */}
        {sub && (
          <p className="grid t-body-s">
            <span className={cn('[grid-area:1/1] text-ink-2 transition-opacity duration-200', saved && 'max-lg:opacity-0')}>{sub}</span>
            <span aria-hidden={!saved} className={cn('[grid-area:1/1] inline-flex items-center gap-1 font-bold text-success transition-opacity duration-200 lg:hidden', saved ? 'opacity-100' : 'opacity-0')}>
              <Check className="size-3.5" strokeWidth={3} /> Saved
            </span>
          </p>
        )}
      </div>
      {/* Web: the tick floats just left of the control it confirms and takes no width, so the row never reflows. */}
      <div className="relative shrink-0">
        <AnimatePresence>
          {saved && (
            <motion.span
              initial={{ opacity: 0, x: 4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none absolute right-full top-1/2 mr-3 inline-flex -translate-y-1/2 items-center gap-1 whitespace-nowrap t-caption font-bold text-success max-lg:hidden"
              role="status"
            >
              <Check className="size-3.5" strokeWidth={3} /> Saved
            </motion.span>
          )}
        </AnimatePresence>
        {control}
      </div>
    </div>
  );
}

function LinkRow({ href, icon: Icon, title, sub }: { href: string; icon: typeof Bell; title: string; sub: string }) {
  return (
    <Link href={href} className="group flex min-h-[72px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-blush text-burgundy">
        <Icon className="size-[19px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block t-body font-bold text-ink">{title}</span>
        <span className="block t-body-s text-ink-2">{sub}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
