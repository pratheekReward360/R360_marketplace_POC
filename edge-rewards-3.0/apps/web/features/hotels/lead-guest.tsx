'use client';

import { Mail, Smartphone, UserRound } from 'lucide-react';
import { useEffect } from 'react';
import { account, type hotels, type Traveller } from '@edge/api';
import { useApi } from '@/lib/api';
import { Card, Chip, Select, Skeleton, TextField } from '@/components/ui';

export interface GuestState {
  /** saved traveller id, 'other', or '' before travellers load */
  mode: string;
  title: hotels.LeadGuest['title'];
  firstName: string;
  lastName: string;
}
export const EMPTY_GUEST: GuestState = { mode: '', title: 'Mr', firstName: '', lastName: '' };

const TITLE: Record<Traveller['title'], hotels.LeadGuest['title']> = { Mr: 'Mr', Mrs: 'Mrs', Ms: 'Ms', Miss: 'Ms', Mstr: 'Mr' };

/** Lead guest as the API wants it, or null when the form is incomplete. */
export function toLeadGuest(g: GuestState, travellers: Traveller[] | undefined): hotels.LeadGuest | null {
  if (g.mode && g.mode !== 'other') {
    const t = travellers?.find((x) => x.id === g.mode);
    return t ? { travellerId: t.id, title: TITLE[t.title], firstName: t.firstName, lastName: t.lastName } : null;
  }
  if (g.mode === 'other' && g.firstName.trim() && g.lastName.trim()) return { title: g.title, firstName: g.firstName.trim(), lastName: g.lastName.trim() };
  return null;
}

export function useTravellers() {
  return useApi(account.listTravellers, undefined, { staleTime: 60_000 });
}

/** "Who's checking in?" — saved adults as chips, or someone else by name. Contact comes from the bank profile. */
export function LeadGuestCard({ value, onChange, error, title = 'Who’s checking in?', note = 'Name as on a government photo ID.' }: { value: GuestState; onChange: (g: GuestState) => void; error?: string | null; title?: string; note?: string }) {
  const { data: travellers, isPending } = useTravellers();
  const { data: me } = useApi(account.me, undefined, { staleTime: 5 * 60_000 });
  const adults = (travellers ?? []).filter((t) => t.type === 'adult');
  const self = adults.find((t) => t.isSelf) ?? adults[0];
  useEffect(() => {
    if (!value.mode && self) onChange({ ...value, mode: self.id });
  }, [self, value, onChange]);

  return (
    <Card id="lead-guest" className="scroll-mt-[140px] p-5 lg:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-burgundy">
          <UserRound className="size-5" />
        </span>
        <div>
          <h2 className="t-h4 text-ink">{title}</h2>
          <p className="t-body-s text-ink-2">{note}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {isPending
          ? [0, 1].map((i) => <Skeleton key={i} className="h-9 w-36 rounded-full" />)
          : adults.map((t) => (
              <Chip key={t.id} selected={value.mode === t.id} onClick={() => onChange({ ...value, mode: t.id })}>
                {t.firstName} {t.lastName}
                {t.isSelf ? ' · You' : ''}
              </Chip>
            ))}
        <Chip selected={value.mode === 'other'} onClick={() => onChange({ ...value, mode: 'other' })}>
          Someone else
        </Chip>
      </div>
      {value.mode === 'other' && (
        <div className="mt-4 grid gap-3 sm:grid-cols-[110px_1fr_1fr]">
          <Select label="Title" value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value as GuestState['title'] })} options={['Mr', 'Ms', 'Mrs', 'Dr'].map((t) => ({ value: t, label: t }))} />
          <TextField label="First name" autoComplete="given-name" value={value.firstName} onChange={(e) => onChange({ ...value, firstName: e.target.value })} error={error && !value.firstName.trim() ? 'Add a first name' : undefined} />
          <TextField label="Last name" autoComplete="family-name" value={value.lastName} onChange={(e) => onChange({ ...value, lastName: e.target.value })} error={error && !value.lastName.trim() ? 'Add a last name' : undefined} />
        </div>
      )}
      {error && value.mode !== 'other' && <p className="mt-3 t-body-s text-danger">{error}</p>}
      <div className="mt-5 flex flex-col gap-1.5 border-t border-line pt-4 t-body-s text-ink-2 sm:flex-row sm:flex-wrap sm:gap-x-5">
        <span className="t-caption font-semibold text-ink-3 sm:w-full">Confirmation goes to</span>
        <span className="flex items-center gap-2">
          <Smartphone className="size-4 text-ink-3" />
          {me?.mobile ?? '—'}
        </span>
        <span className="flex items-center gap-2">
          <Mail className="size-4 text-ink-3" />
          {me?.email ?? '—'}
        </span>
      </div>
    </Card>
  );
}
