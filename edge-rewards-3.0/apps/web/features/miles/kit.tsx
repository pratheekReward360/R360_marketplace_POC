'use client';

import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { account, miles } from '@edge/api';
import { fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, BrandLogo, Card, Skeleton, Stepper } from '@/components/ui';

export type Partner = miles.Partner;

export const FLOW_STEPS = ['Partner', 'Link', 'Amount', 'Verify'];

/** Partner units for an amount of EDGE Miles. */
export const partnerOut = (p: Pick<Partner, 'ratio'>, m: number) => Math.floor((m * p.ratio.partner) / p.ratio.edge);
export const ratioLabel = (p: Pick<Partner, 'ratio'>) => `${p.ratio.edge} : ${p.ratio.partner}`;

/** Linked memberships keyed by partner id (from account.memberships.list). */
export function useMemberships() {
  const q = useApi(account.listMemberships);
  const byPartner = new Map((q.data ?? []).map((m) => [m.partnerId, m]));
  return { ...q, byPartner };
}

/** Everything a flow step needs: partner, limits, membership. */
export function usePartnerFlow(id: string) {
  const p = useApi(miles.getPartner, { params: { id } });
  const m = useMemberships();
  return {
    partner: p.data?.partner,
    limits: p.data?.limits,
    membership: m.byPartner.get(id) ?? null,
    isPending: p.isPending || m.isPending,
    error: p.error ?? m.error,
    refetch: () => (p.refetch(), m.refetch()),
  };
}

/** Partner tile: real logo, programme, linked state. Selection = border + tick + tint (no scale). */
export function PartnerTile({ p, linked, selected, onSelect }: { p: Partner; linked: boolean; selected?: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        'relative flex h-full w-full flex-col items-start gap-3 rounded-lg p-3.5 text-left shadow-card transition lg:p-4',
        selected ? 'bg-blush/50 ring-2 ring-inset ring-burgundy' : 'bg-white ring-1 ring-inset ring-line hover:ring-line-strong',
      )}
    >
      <BrandLogo src={p.logo} name={p.name} size={48} />
      <span className="w-full min-w-0">
        <span className="block truncate t-body font-bold text-ink">{p.programme}</span>
        <span className="block truncate t-caption text-ink-3">{p.name}</span>
        <span className="mt-1.5 block">
          {linked ? (
            <Badge tone="success" icon={<Check className="size-3.5" strokeWidth={3} aria-hidden />}>
              Linked
            </Badge>
          ) : (
            <span className="inline-flex h-6 items-center t-micro font-semibold text-ink-3">Not linked yet</span>
          )}
        </span>
      </span>
      {selected && (
        <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-burgundy text-white" aria-hidden>
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

/** The flow card: stepper on top, then the step's content. */
export function FlowCard({ step, children, className }: { step: number; children: ReactNode; className?: string }) {
  return (
    <Card className={cn('p-5 lg:p-7', className)}>
      <Stepper steps={FLOW_STEPS} current={step} className="mb-6 lg:mb-8" />
      {children}
    </Card>
  );
}

/** "Singapore Airlines · KrisFlyer" header used at the top of flow cards. */
export function PartnerHead({ p, right }: { p: Partner; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-3.5">
      <BrandLogo src={p.logo} name={p.name} size={52} />
      <div className="min-w-0 flex-1">
        <p className="truncate t-h4 text-ink">{p.programme}</p>
        <p className="line-clamp-2 t-body-s text-ink-2">
          {p.name}
          {p.alliance ? <span className="whitespace-nowrap max-xs:whitespace-normal"> · {p.alliance}</span> : ''}
        </p>
      </div>
      {right}
    </div>
  );
}

export function FlowSkeleton() {
  return (
    <>
      <div className="container-edge pb-6 pt-16 lg:pt-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-10 w-64" />
      </div>
      <div className="container-edge pb-16 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="rounded-lg border border-line bg-white p-5 lg:p-7">
          <Skeleton className="h-7 w-full" />
          <div className="mt-8 flex items-center gap-3.5">
            <Skeleton className="size-[52px] rounded-[22%]" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="mt-8 h-14 w-full" />
          <Skeleton className="mt-4 h-10 w-2/3" />
        </div>
        <Skeleton className="hidden h-[360px] rounded-lg lg:block" />
      </div>
    </>
  );
}

export const milesLine = (n: number, unit = 'EDGE Miles') => `${fmtNum(n)} ${unit}`;

/** Fixed phone action bar for flow pages (no tab bar there). */
export function PhoneBar({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
      <div className="flex items-center gap-3">{children}</div>
    </div>
  );
}
