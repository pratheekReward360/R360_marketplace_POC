'use client';

import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, Check, CircleCheck, Link2, ShieldCheck } from 'lucide-react';
import { use, useState, type FormEvent } from 'react';
import { account, isApiError } from '@edge/api';
import { fmtDate } from '@edge/core';
import { useApi, useApiMutation } from '@/lib/api';
import { AhaTip, Badge, Button, Card, EmptyState, ErrorState, KV, PageHeader, TextField, toast } from '@/components/ui';
import { FlowCard, FlowSkeleton, PartnerHead, PhoneBar, usePartnerFlow } from './kit';

export function LinkPage({ params }: { params: Promise<{ partner: string }> }) {
  const { partner: id } = use(params);
  const f = usePartnerFlow(id);
  if (f.error)
    return (
      <>
        <PageHeader back={{ href: '/miles', label: 'Points/Miles Transfer' }} eyebrow="Points/Miles Transfer" lead="Partner " accent="not found" />
        <div className="container-edge pb-12">
          <Card>
            {isApiError(f.error) && f.error.status === 404 ? (
              <EmptyState icon={<Link2 />} title="We don't transfer to that partner" body="Pick one of our seven airline and hotel partners." action={<Button href="/miles">See partners</Button>} />
            ) : (
              <ErrorState error={f.error} onRetry={f.refetch} />
            )}
          </Card>
        </div>
      </>
    );
  if (f.isPending || !f.partner) return <FlowSkeleton />;
  return <LinkView key={id} p={f.partner} membership={f.membership} />;
}

function LinkView({ p, membership }: { p: NonNullable<ReturnType<typeof usePartnerFlow>['partner']>; membership: ReturnType<typeof usePartnerFlow>['membership'] }) {
  const router = useRouter();
  const { data: me } = useApi(account.me);
  const [number, setNumber] = useState('');
  const [last, setLast] = useState('');
  const [errors, setErrors] = useState<{ number?: string; last?: string; form?: string }>({});
  const [relink, setRelink] = useState(false);

  const link = useApiMutation(account.linkMembership, {
    invalidates: [account.listMemberships],
    onSuccess: (m) => {
      toast.success(`${p.programme} linked`, { description: `${m.memberNumber} · ${m.nameOnAccount}` });
      router.push(`/miles/${p.id}`, { transitionTypes: ['nav-forward'] } as never);
    },
    onError: (e) => {
      if (e.code === 'name_mismatch')
        setErrors({ last: `This doesn't match your ${p.programme} account. Use your last name exactly as it is on your ${p.programme} profile.` });
      else setErrors({ form: e.message });
    },
  });
  const unlink = useApiMutation(account.unlinkMembership, { invalidates: [account.listMemberships], onSuccess: () => (setRelink(false), toast(`${p.programme} unlinked`)) });

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const n = number.replace(/\s/g, '');
    const next: typeof errors = {};
    if (n.length < 5) next.number = `Enter your ${p.memberNumber.label}.`;
    else if (!/^[A-Za-z0-9]+$/.test(n)) next.number = 'Use letters and numbers only.';
    if (!last.trim()) next.last = 'Enter your last name.';
    setErrors(next);
    if (Object.keys(next).length) return;
    link.mutate({ body: { partnerId: p.id, memberNumber: n, lastName: last.trim() } });
  };

  const linked = membership && !relink;

  return (
    <>
      <PageHeader back={{ href: `/miles?partner=${p.id}`, label: 'Points/Miles Transfer' }} eyebrow="Points/Miles Transfer" lead="Link " accent={p.programme} phoneTitle={`Link ${p.programme}`} sub="Link once. Transfer any time after that." />
      <div className="container-edge pb-[calc(112px+env(safe-area-inset-bottom))] lg:pb-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <FlowCard step={linked ? 2 : 1}>
            <PartnerHead p={p} right={linked ? <Badge tone="success">Linked</Badge> : undefined} />
            {linked ? (
              <div className="mt-6 lg:max-w-[520px]">
                <div className="flex items-start gap-3 rounded-lg bg-success-soft p-4">
                  <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
                  <p className="t-body-s text-ink">
                    Your {p.programme} account <span className="font-bold">{membership.memberNumber}</span> is linked. You can transfer now.
                  </p>
                </div>
                <div className="mt-4">
                  <KV label="Name on account" value={membership.nameOnAccount} />
                  <KV label="Linked on" value={fmtDate(membership.linkedAt)} />
                </div>
                <Button variant="secondary" className="mt-6" loading={unlink.isPending} onClick={() => unlink.mutate({ params: { id: membership.id } })}>
                  Link a different account
                </Button>
              </div>
            ) : (
              <form id="link-form" className="mt-6 space-y-4 lg:max-w-[520px]" onSubmit={submit} noValidate>
                <TextField
                  label={p.memberNumber.label}
                  placeholder={p.memberNumber.placeholder}
                  hint={p.memberNumber.hint}
                  error={errors.number}
                  value={number}
                  onChange={(e) => (setNumber(e.target.value.toUpperCase()), errors.number && setErrors((x) => ({ ...x, number: undefined })))}
                  autoComplete="off"
                  inputMode={p.id === 'indigo-bluchip' ? 'text' : 'numeric'}
                  maxLength={16}
                  autoFocus
                />
                <TextField
                  label="Last name on the account"
                  placeholder={`As on your ${p.programme} profile`}
                  hint={me ? `Your Axis Bank profile name is ${me.name}. The names must match.` : undefined}
                  error={errors.last}
                  value={last}
                  onChange={(e) => (setLast(e.target.value), (errors.last || errors.form) && setErrors({}))}
                  autoComplete="family-name"
                  maxLength={40}
                />
                {errors.form && (
                  <div role="alert" className="flex items-start gap-3 rounded-lg bg-danger-soft p-4">
                    <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                    <div>
                      <p className="t-body-s font-bold text-ink">We couldn&apos;t link this account</p>
                      <p className="t-body-s text-ink-2">{errors.form}</p>
                    </div>
                  </div>
                )}
                <p className="flex items-start gap-2 t-caption text-ink-3">
                  <ShieldCheck className="mt-px size-4 shrink-0" aria-hidden />
                  By linking, you let Axis Bank share your name and membership number with {p.name} to check the account.
                </p>
              </form>
            )}
          </FlowCard>

          <aside className="mt-4 space-y-4 lg:sticky lg:top-[136px] lg:mt-0">
            <Card className="p-5 lg:p-6">
              <h2 className="t-h4 text-ink">Why link?</h2>
              <ul className="mt-3 space-y-2.5 t-body-s text-ink-2">
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  </span>
                  We send miles only to an account in your name, so they always reach you.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  </span>
                  You link once. Every transfer after that takes two taps and an OTP.
                </li>
                <li className="flex gap-2.5">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
                    <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  </span>
                  {p.unit} arrive {p.eta.toLowerCase()}.
                </li>
              </ul>
              <div className="mt-6 max-lg:hidden">
                {linked ? (
                  <Button size="lg" full href={`/miles/${p.id}`} trailing={<ArrowRight className="size-4" aria-hidden />}>
                    Transfer to {p.programme}
                  </Button>
                ) : (
                  <Button type="submit" form="link-form" size="lg" full loading={link.isPending}>
                    Link {p.programme}
                  </Button>
                )}
              </div>
            </Card>
            <AhaTip>{p.sweetSpot}.</AhaTip>
          </aside>
        </div>
      </div>
      <PhoneBar>
        {linked ? (
          <Button size="lg" full href={`/miles/${p.id}`} trailing={<ArrowRight className="size-4" aria-hidden />}>
            Transfer to {p.programme}
          </Button>
        ) : (
          <Button size="lg" full loading={link.isPending} onClick={() => submit()}>
            Link {p.programme}
          </Button>
        )}
      </PhoneBar>
    </>
  );
}

