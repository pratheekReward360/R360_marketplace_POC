'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Link2, Unlink } from 'lucide-react';
import { account, type Membership } from '@edge/api';
import { fmtDate } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { BrandLogo, Button, Card, ErrorState, Sheet, Skeleton, toast } from '@/components/ui';
import { maskTail } from '@/features/points/visuals';
import { AccountLayout } from './layout';

/** Transfer partners (ids match the miles journey: /miles/<id>). */
export const PARTNERS: { id: string; name: string; logo: string; kind: 'Airline' | 'Hotel' }[] = [
  { id: 'krisflyer', name: 'Singapore Airlines KrisFlyer', logo: '/EdgeRewards3.0/assets/logos/singapore-airlines.svg', kind: 'Airline' },
  { id: 'air-india-maharaja', name: 'Air India Maharaja Club', logo: '/EdgeRewards3.0/assets/logos/air-india.svg', kind: 'Airline' },
  { id: 'indigo-bluchip', name: 'IndiGo BluChip', logo: '/EdgeRewards3.0/assets/logos/indigo.svg', kind: 'Airline' },
  { id: 'etihad-guest', name: 'Etihad Guest', logo: '/EdgeRewards3.0/assets/logos/etihad.svg', kind: 'Airline' },
  { id: 'flying-blue', name: 'Air France KLM Flying Blue', logo: '/EdgeRewards3.0/assets/logos/air-france.svg', kind: 'Airline' },
  { id: 'marriott-bonvoy', name: 'Marriott Bonvoy', logo: '/EdgeRewards3.0/assets/logos/marriott.svg', kind: 'Hotel' },
  { id: 'hilton-honors', name: 'Hilton Honors', logo: '/EdgeRewards3.0/assets/logos/hilton.svg', kind: 'Hotel' },
];

export function MembershipsPage() {
  const { data, isPending, error, refetch } = useApi(account.listMemberships);
  const [confirm, setConfirm] = useState<Membership | null>(null);
  const unlink = useApiMutation(account.unlinkMembership, {
    invalidates: [account.listMemberships],
    onSuccess: () => {
      toast.success(`${confirm?.programme ?? 'Programme'} unlinked`);
      setConfirm(null);
    },
    onError: (e) => toast.error(e.message),
  });
  const linked = data ?? [];
  const available = PARTNERS.filter((p) => !linked.some((m) => m.partnerId === p.id));
  const partner = (id: string) => PARTNERS.find((p) => p.id === id);

  return (
    <AccountLayout lead="Loyalty " accent="memberships" sub="Link airline and hotel programmes to transfer EDGE Miles in a few taps." phoneTitle="Memberships">
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : (
        <div className="flex flex-col gap-8">
          <section>
            <h2 className="mb-3 t-h3 text-ink">Linked</h2>
            {isPending ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1].map((i) => (
                  <Skeleton key={i} className="h-[148px] rounded-lg" />
                ))}
              </div>
            ) : linked.length === 0 ? (
              <Card className="flex items-center gap-4 p-5">
                <span className="grid size-12 place-items-center rounded-full bg-blush text-burgundy">
                  <Link2 className="size-5" />
                </span>
                <p className="t-body text-ink-2">No programmes linked yet. Pick one below to start.</p>
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
                <AnimatePresence initial={false}>
                  {linked.map((m) => {
                    const p = partner(m.partnerId);
                    return (
                      <motion.div key={m.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
                        <Card className="flex h-full flex-col p-5">
                          <div className="flex items-start gap-4">
                            {p ? <BrandLogo src={p.logo} name={p.name} size={48} /> : <span className="size-12 rounded-[22%] bg-canvas" />}
                            <div className="min-w-0 flex-1">
                              <p className="t-h4 text-ink">{m.programme}</p>
                              <p className="mt-0.5 t-body-s text-ink-2">
                                {maskTail(m.memberNumber)} · {m.nameOnAccount}
                              </p>
                              <p className="mt-1 t-caption text-ink-3">Linked {fmtDate(m.linkedAt)}</p>
                            </div>
                          </div>
                          <div className="mt-auto flex items-center gap-2 pt-5">
                            <Button href={`/miles/${m.partnerId}`} size="sm" variant="secondary" trailing={<ArrowRight className="size-4" />}>
                              Transfer miles
                            </Button>
                            <Button size="sm" variant="ghost" leading={<Unlink className="size-4" />} onClick={() => setConfirm(m)} className="text-ink-2 hover:bg-canvas">
                              Unlink
                            </Button>
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </section>

          {!isPending && available.length > 0 && (
            <section>
              <h2 className="mb-3 t-h3 text-ink">Link another programme</h2>
              <Card className="divide-y divide-line overflow-hidden">
                {available.map((p) => (
                  <Link key={p.id} href={`/miles/${p.id}/link`} transitionTypes={['nav-forward']} className="group flex min-h-[72px] items-center gap-4 px-4 py-3 transition-colors hover:bg-canvas/70 lg:px-5">
                    <BrandLogo src={p.logo} name={p.name} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate t-body font-bold text-ink">{p.name}</span>
                      <span className="block t-body-s text-ink-2">{p.kind} partner</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 t-body-s font-bold text-burgundy">
                      Link <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </Card>
            </section>
          )}
        </div>
      )}

      <Sheet
        open={!!confirm}
        onOpenChange={(v) => !v && setConfirm(null)}
        size="sm"
        title={`Unlink ${confirm?.programme ?? ''}?`}
        description="You can link it again any time. Transfers already sent are not affected."
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirm(null)}>
              Keep it
            </Button>
            <Button variant="destructive" className="flex-1" loading={unlink.isPending} onClick={() => confirm && unlink.mutate({ params: { id: confirm.id } })}>
              Unlink
            </Button>
          </div>
        }
      >
        {confirm && (
          <div className="flex items-center gap-3.5">
            {partner(confirm.partnerId) && <BrandLogo src={partner(confirm.partnerId)!.logo} name={confirm.programme} size={48} />}
            <div className="min-w-0">
              <p className="truncate t-body font-bold text-ink">{confirm.programme}</p>
              <p className="t-body-s text-ink-2">Member {maskTail(confirm.memberNumber)}</p>
            </div>
          </div>
        )}
      </Sheet>
    </AccountLayout>
  );
}
