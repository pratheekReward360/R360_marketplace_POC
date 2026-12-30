'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Bell, ChevronRight, FileText, Gift, Headset, History, LifeBuoy, LogOut, MessageSquareText, Package, Plane, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { account, auth, help, notifications, orders } from '@edge/api';
import { fmtDate, fmtNum, initials } from '@edge/core';
import { useApi, useApiMutation, useWallet } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Card, ErrorState, PageHeader, Skeleton, toast } from '@/components/ui';
import { useHydrated } from '@/features/points/visuals';
import { ACCOUNT_NAV } from './layout';
import { isStandalone, openInstall } from '@/lib/install';

type Row = { href?: string; label: string; sub?: string; icon: typeof Bell; count?: number; onClick?: () => void; danger?: boolean };

export function AccountPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { data: me, isPending, error, refetch } = useApi(account.me);
  const { data: wd } = useWallet();
  const w = hydrated ? wd : undefined;
  const { data: o } = useApi(orders.listOrders, { query: { limit: 1 } });
  const { data: nd } = useApi(notifications.listNotifications);
  const n = hydrated ? nd : undefined;
  const { data: t } = useApi(help.listTickets);
  const openTickets = t?.filter((x) => x.status.code !== 'resolved').length ?? 0;
  const logout = useApiMutation(auth.logout, {
    onSuccess: () => {
      toast('You are signed out');
      router.push('/login');
    },
  });

  // Three groups of six rows, every row with a sub-line, so the three cards are the same height.
  const activity: Row[] = [
    { href: '/orders', label: 'My orders', sub: o ? `${o.total} orders and bookings` : 'Everything you bought', icon: Package },
    { href: '/trips', label: 'My trips', sub: 'Flights, hotels, experiences', icon: Plane },
    { href: '/vouchers/wallet', label: 'My vouchers', sub: 'Codes and PINs', icon: Gift },
    { href: '/points/history', label: 'Points history', sub: 'Earned, redeemed, moved', icon: History },
    { href: '/notifications', label: 'Notifications', sub: n && !n.unread ? 'All caught up' : 'Alerts and updates', icon: Bell, count: n?.unread },
    { href: '/help#requests', label: 'Service requests', sub: 'Track what you raised', icon: MessageSquareText, count: openTickets || undefined },
  ];
  const details: Row[] = ACCOUNT_NAV.map((x) => ({ href: x.href, label: x.label, sub: x.sub, icon: x.icon }));
  // Inside the installed app there's nothing to install.
  const appMode = hydrated && isStandalone();
  const support: Row[] = [
    ...(appMode ? [] : [{ label: 'Get the EDGE app', sub: 'Add it to your home screen', icon: Smartphone, onClick: openInstall }]),
    { href: '/help', label: 'Help centre', sub: 'Answers in seconds', icon: LifeBuoy },
    { href: '/help/contact', label: 'Contact us', sub: '24 × 7 for Burgundy', icon: Headset },
    { href: `/aha?q=${encodeURIComponent('I need help with my account')}`, label: 'Ask AHA!', sub: 'Your EDGE assistant', icon: Sparkles },
    { href: '/legal/terms', label: 'Terms and conditions', sub: 'Programme rules', icon: FileText },
    { href: '/legal/privacy', label: 'Privacy policy', sub: 'How we use your data', icon: ShieldCheck },
    { label: 'Sign out', sub: 'End this session', icon: LogOut, onClick: () => logout.mutate({}), danger: true },
  ];

  return (
    <>
      <PageHeader back={{ href: '/', label: 'Home' }} eyebrow="EDGE REWARDS" lead="My " accent="account" phoneTitle="Account" />
      <div className="container-edge pb-tabbar lg:pb-16">
        {/* Profile summary */}
        {error ? (
          <Card>
            <ErrorState error={error} onRetry={refetch} />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="grid lg:grid-cols-[minmax(0,1fr)_auto]">
              <div className="flex min-w-0 items-center gap-4 p-5 lg:gap-5 lg:p-7">
                <span className="grid size-16 shrink-0 place-items-center rounded-full bg-lavender t-h3 text-burgundy ring-1 ring-inset ring-lavender-strong lg:size-20 lg:t-h2 lg:font-bold">{me ? initials(me.name) : ''}</span>
                <div className="min-w-0 flex-1">
                  {isPending || !me ? (
                    <>
                      <Skeleton className="h-6 w-44" />
                      <Skeleton className="mt-2 h-4 w-56" />
                    </>
                  ) : (
                    <>
                      <p className="truncate t-h3 text-ink lg:t-h2 lg:font-bold">{me.name}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 t-body-s text-ink-2">
                        <Badge tone="solid">{me.tier}</Badge>
                        <span>Since {fmtDate(me.memberSince)}</span>
                      </p>
                      <p className="mt-1.5 t-body-s text-ink-3 lg:flex lg:gap-2">
                        <span className="block truncate">{me.mobile}</span>
                        <span className="hidden lg:inline" aria-hidden>
                          ·
                        </span>
                        <span className="block truncate">{me.email}</span>
                      </p>
                      <Link href="/account/profile" className="tap-target mt-2 inline-flex t-body-s font-bold text-burgundy hover:underline">
                        View profile
                      </Link>
                    </>
                  )}
                </div>
              </div>
              <dl className="grid grid-cols-3 divide-x divide-line border-t border-line lg:border-l lg:border-t-0">
                {[
                  { label: 'Points', value: w ? fmtNum(w.points) : null, href: '/points' },
                  { label: 'Expiring', value: w ? fmtNum(w.expiring?.points ?? 0) : null, href: '/points/expiring' },
                  // A zero is noise: show open requests only when there are some, otherwise EDGE Miles.
                  openTickets > 0 ? { label: 'Open requests', value: String(openTickets), href: '/help#requests' } : { label: 'EDGE Miles', value: w ? fmtNum(w.miles) : null, href: '/miles' },
                ].map((s) => (
                  <Link key={s.label} href={s.href} className="flex flex-col justify-center px-3 py-4 text-center transition-colors hover:bg-canvas/70 lg:min-w-[160px] lg:px-6">
                    <dt className="t-caption text-ink-3">{s.label}</dt>
                    <dd className="mt-1 t-stat-s text-ink lg:t-stat">{s.value ?? <Skeleton className="mx-auto h-6 w-14" />}</dd>
                  </Link>
                ))}
              </dl>
            </div>
          </Card>
        )}

        <div className="mt-6 grid items-stretch gap-6 lg:mt-8 lg:grid-cols-3">
          <Group title="Your activity" rows={activity} />
          <Group title="Your details" rows={details} />
          <Group title="Help and legal" rows={support} />
        </div>

        <p className="mt-8 text-center t-caption text-ink-3 lg:text-left">Signed in with your Axis Bank mobile number. Sessions end after 10 minutes without activity.</p>
      </div>
    </>
  );
}

function Group({ title, rows }: { title: string; rows: Row[] }) {
  const cls = 'group flex min-h-[68px] w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-canvas/70 active:bg-canvas lg:px-5';
  return (
    <section className="flex flex-col">
      <h2 className="mb-3 t-eyebrow text-ink-3">{title}</h2>
      <Card className="flex-1 divide-y divide-line overflow-hidden">
        {rows.map((r, i) => {
          const inner = (
            <>
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-[12px]', r.danger ? 'bg-danger-soft text-danger' : 'bg-blush text-burgundy')}>
                <r.icon className="size-[19px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block truncate t-body font-bold', r.danger ? 'text-danger' : 'text-ink')}>{r.label}</span>
                {r.sub && <span className="block truncate t-body-s text-ink-2">{r.sub}</span>}
              </span>
              {!!r.count && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-pink px-1.5 t-micro font-bold text-white">{r.count}</span>}
              {!r.danger && <ChevronRight className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden />}
            </>
          );
          return (
            <motion.div key={r.label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
              {r.href ? (
                <Link href={r.href} transitionTypes={['nav-forward']} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={r.onClick} className={cls}>
                  {inner}
                </button>
              )}
            </motion.div>
          );
        })}
      </Card>
    </section>
  );
}
