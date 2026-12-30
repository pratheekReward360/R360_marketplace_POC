'use client';

import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookUser, CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { account, call, type Traveller } from '@edge/api';
import { fmtDate, initials } from '@edge/core';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { useClientValue } from '@/lib/client-value';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Checkbox, EmptyState, ErrorState, Segmented, Select, Sheet, Skeleton, TextField, toast } from '@/components/ui';
import { maskTail } from '@/features/points/visuals';
import { AccountLayout } from './layout';
import { ActionBar, RowAction } from './row-action';

type Input = Omit<Traveller, 'id' | 'isSelf'>;
type Kind = Input['type'];
type TitleT = Input['title'];

const TITLES: Record<Kind, TitleT[]> = { adult: ['Mr', 'Ms', 'Mrs'], child: ['Mstr', 'Miss'], infant: ['Mstr', 'Miss'] };
const GENDER: Record<TitleT, Input['gender']> = { Mr: 'male', Mstr: 'male', Ms: 'female', Mrs: 'female', Miss: 'female' };
const KIND_LABEL: Record<Kind, string> = { adult: 'Adult', child: 'Child', infant: 'Infant' };
const AIRLINES: Record<string, string> = { '6E': 'IndiGo', AI: 'Air India', SQ: 'Singapore Airlines', EY: 'Etihad', QP: 'Akasa Air' };

const EMPTY: Input = { title: 'Mr', firstName: '', lastName: '', dob: '', gender: 'male', type: 'adult', nationality: 'Indian' };

function ageOn(dob: string, now: Date) {
  const [y, m, d] = dob.split('-').map(Number);
  if (!y || !m || !d) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
}
const kindFor = (age: number): Kind => (age >= 12 ? 'adult' : age >= 2 ? 'child' : 'infant');

export function TravellersPage() {
  const { data, isPending, error, refetch } = useApi(account.listTravellers);
  const now = useClientValue(() => new Date());
  const invalidate = useInvalidate();
  const [editing, setEditing] = useState<{ id: string | null; value: Input } | null>(null);
  const remove = useApiMutation(account.deleteTraveller, { invalidates: [account.listTravellers] });

  const onDelete = (t: Traveller) => {
    const { id, isSelf, ...rest } = t;
    void isSelf;
    remove.mutate(
      { params: { id } },
      {
        onSuccess: () =>
          toast(`${t.firstName} removed`, {
            action: {
              label: 'Undo',
              onClick: async () => {
                await call(account.createTraveller, { body: rest });
                await invalidate(account.listTravellers);
              },
            },
          }),
      },
    );
  };

  const list = data ?? [];
  return (
    <AccountLayout
      lead="Saved "
      accent="travellers"
      sub="Book flights in seconds. Names must match the passport or government ID."
      phoneTitle="Saved travellers"
      phoneActions={[{ icon: <Plus />, label: 'Add traveller', onClick: () => setEditing({ id: null, value: EMPTY }) }]}
    >
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[176px] rounded-lg" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<BookUser />} title="No saved travellers" body="Save family and friends once, then pick them at checkout." action={<Button onClick={() => setEditing({ id: null, value: EMPTY })}>Add traveller</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
          <AnimatePresence initial={false}>
            {list.map((t) => {
              const age = now ? ageOn(t.dob, now) : null;
              return (
                <motion.div key={t.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
                  <Card className="flex h-full flex-col p-5">
                    <div className="flex items-start gap-3.5">
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-lavender t-body font-bold text-burgundy ring-1 ring-inset ring-lavender-strong">{initials(`${t.firstName} ${t.lastName}`)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate t-h4 text-ink">
                          {t.title} {t.firstName} {t.lastName}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {t.isSelf && <Badge tone="solid">You</Badge>}
                          <Badge tone="neutral">{KIND_LABEL[t.type]}</Badge>
                        </div>
                      </div>
                    </div>
                    <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 t-body-s">
                      <dt className="text-ink-3">Born</dt>
                      <dd className="text-ink">
                        {fmtDate(t.dob)}
                        {age !== null && <span className="text-ink-3"> · {age} yrs</span>}
                      </dd>
                      <dt className="text-ink-3">Passport</dt>
                      <dd className="text-ink">{t.passport ? `${maskTail(t.passport.number)} · until ${new Date(t.passport.expiry).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}` : <span className="text-ink-3">Not added</span>}</dd>
                      {t.frequentFlyer && (
                        <>
                          <dt className="text-ink-3">Flyer no.</dt>
                          <dd className="text-ink">
                            {AIRLINES[t.frequentFlyer.airline] ?? t.frequentFlyer.airline} {maskTail(t.frequentFlyer.number)}
                          </dd>
                        </>
                      )}
                    </dl>
                    <ActionBar className="mt-4">
                      <RowAction icon={<Pencil />} onClick={() => setEditing({ id: t.id, value: { ...t } })}>
                        Edit
                      </RowAction>
                      {!t.isSelf && (
                        <RowAction icon={<Trash2 />} danger onClick={() => onDelete(t)} disabled={remove.isPending}>
                          Remove
                        </RowAction>
                      )}
                    </ActionBar>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
          <button
            type="button"
            onClick={() => setEditing({ id: null, value: EMPTY })}
            className={cn(
              'hidden items-center justify-center gap-3 rounded-lg border-2 border-dashed border-line-strong text-burgundy transition hover:border-burgundy hover:bg-blush/40 lg:flex',
              list.length % 2 === 0 ? 'min-h-[72px] flex-row lg:col-span-2' : 'min-h-[160px] flex-col',
            )}
          >
            <span className="grid size-11 place-items-center rounded-full bg-blush">
              <Plus className="size-5" />
            </span>
            <span className="t-body font-bold">Add a traveller</span>
          </button>
        </div>
      )}
      <TravellerSheet editing={editing} onClose={() => setEditing(null)} now={now} isSelf={!!list.find((x) => x.id === editing?.id)?.isSelf} />
    </AccountLayout>
  );
}

type Errors = Partial<Record<'firstName' | 'lastName' | 'dob' | 'passport' | 'expiry', string>>;

function TravellerSheet({ editing, onClose, now, isSelf }: { editing: { id: string | null; value: Input } | null; onClose: () => void; now: Date | null; isSelf: boolean }) {
  const [t, setT] = useState<Input>(EMPTY);
  const [withPassport, setWithPassport] = useState(false);
  const [pp, setPp] = useState({ number: '', expiry: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [openFor, setOpenFor] = useState<typeof editing>(null);
  if (editing !== openFor) {
    setOpenFor(editing);
    if (editing) {
      setT(editing.value);
      setWithPassport(!!editing.value.passport);
      setPp(editing.value.passport ?? { number: '', expiry: '' });
      setErrors({});
    }
  }
  const create = useApiMutation(account.createTraveller, { invalidates: [account.listTravellers] });
  const update = useApiMutation(account.updateTraveller, { invalidates: [account.listTravellers] });
  const busy = create.isPending || update.isPending;
  const age = now && t.dob ? ageOn(t.dob, now) : null;

  const set = <K extends keyof Input>(k: K, v: Input[K]) => setT((x) => ({ ...x, [k]: v }));
  const setKind = (k: Kind) => setT((x) => ({ ...x, type: k, title: TITLES[k].includes(x.title) ? x.title : x.gender === 'female' ? TITLES[k][TITLES[k].length - 1]! : TITLES[k][0]! }));
  const setTitle = (v: TitleT) => setT((x) => ({ ...x, title: v, gender: GENDER[v] }));
  const setDob = (v: string) => {
    setT((x) => {
      const a = now && v ? ageOn(v, now) : null;
      if (a === null || a < 0) return { ...x, dob: v };
      const k = kindFor(a);
      return { ...x, dob: v, type: k, title: TITLES[k].includes(x.title) ? x.title : x.gender === 'female' ? TITLES[k][TITLES[k].length - 1]! : TITLES[k][0]! };
    });
    setErrors((e) => ({ ...e, dob: undefined }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Errors = {};
    const name = /^[A-Za-z][A-Za-z .'-]*$/;
    if (!t.firstName.trim()) errs.firstName = 'Enter the first name as on the ID';
    else if (!name.test(t.firstName.trim())) errs.firstName = 'Use letters only, as on the ID';
    if (!t.lastName.trim()) errs.lastName = 'Enter the last name as on the ID';
    else if (!name.test(t.lastName.trim())) errs.lastName = 'Use letters only, as on the ID';
    if (!t.dob) errs.dob = 'Enter the date of birth';
    else if (age !== null && age < 0) errs.dob = 'Date of birth cannot be in the future';
    else if (age !== null && kindFor(age) !== t.type) errs.dob = `At ${age} this traveller books as ${KIND_LABEL[kindFor(age)].toLowerCase()}`;
    if (withPassport) {
      const masked = pp.number.includes('•');
      if (!masked && !/^[A-Z][0-9]{7}$/.test(pp.number.trim().toUpperCase())) errs.passport = 'Indian passports look like A1234567';
      if (!pp.expiry) errs.expiry = 'Enter the expiry date';
      else if (now && new Date(pp.expiry) <= now) errs.expiry = 'This passport has expired';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body: Input = {
      ...t,
      firstName: t.firstName.trim(),
      lastName: t.lastName.trim(),
      passport: withPassport ? { number: pp.number.includes('•') ? pp.number : pp.number.trim().toUpperCase(), expiry: pp.expiry } : undefined,
    };
    const done = { onSuccess: () => (toast.success(editing?.id ? 'Traveller updated' : `${body.firstName} saved`), onClose()), onError: (err: Error) => toast.error(err.message) };
    if (editing?.id) update.mutate({ params: { id: editing.id }, body }, done);
    else create.mutate({ body }, done);
  };

  const sixMonths = now && pp.expiry ? (new Date(pp.expiry).getTime() - now.getTime()) / 86_400_000 < 183 && new Date(pp.expiry) > now : false;

  return (
    <Sheet
      open={!!editing}
      onOpenChange={(v) => !v && onClose()}
      title={editing?.id ? 'Edit traveller' : 'Add a traveller'}
      description="Enter names exactly as on the passport or government ID."
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none">
            Cancel
          </Button>
          <Button type="submit" form="traveller-form" loading={busy} className="flex-1">
            {editing?.id ? 'Save changes' : 'Save traveller'}
          </Button>
        </div>
      }
    >
      <form id="traveller-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <p className="mb-1.5 t-body-s font-semibold text-ink-2">Traveller type</p>
          <Segmented options={(['adult', 'child', 'infant'] as const).map((k) => ({ value: k, label: KIND_LABEL[k] }))} value={t.type} onChange={setKind} />
          <p className="mt-1.5 t-caption text-ink-3">Adult 12+ · Child 2–11 · Infant under 2</p>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-3 sm:grid-cols-[120px_1fr_1fr]">
          <Select label="Title" value={t.title} onChange={(e) => setTitle(e.target.value as TitleT)} options={TITLES[t.type].map((x) => ({ value: x, label: x }))} />
          <TextField label="First and middle name" autoComplete="given-name" value={t.firstName} onChange={(e) => (set('firstName', e.target.value), setErrors((x) => ({ ...x, firstName: undefined })))} error={errors.firstName} />
          <TextField label="Last name" autoComplete="family-name" value={t.lastName} onChange={(e) => (set('lastName', e.target.value), setErrors((x) => ({ ...x, lastName: undefined })))} error={errors.lastName} className="max-sm:col-span-2" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <DateField label="Date of birth" value={t.dob} max={now ? now.toISOString().slice(0, 10) : undefined} onChange={setDob} error={errors.dob} hint={age !== null && age >= 0 ? `${age} years old` : undefined} />
          <Select label="Nationality" value={t.nationality} onChange={(e) => set('nationality', e.target.value)} options={['Indian', 'British', 'American', 'Singaporean', 'Emirati', 'Other'].map((x) => ({ value: x, label: x }))} />
        </div>
        <div className="border-t border-line pt-4">
          <Checkbox checked={withPassport} onChange={setWithPassport} label="Add passport details" sub="Needed for international flights" />
          {withPassport && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <TextField label="Passport number" autoCapitalize="characters" value={pp.number} onChange={(e) => (setPp((x) => ({ ...x, number: e.target.value })), setErrors((x) => ({ ...x, passport: undefined })))} error={errors.passport} />
              <DateField label="Expiry date" value={pp.expiry} onChange={(v) => (setPp((x) => ({ ...x, expiry: v })), setErrors((x) => ({ ...x, expiry: undefined })))} error={errors.expiry} hint={sixMonths ? 'Expires within 6 months. Many countries need more.' : undefined} />
            </div>
          )}
        </div>
        {isSelf && <p className="t-caption text-ink-3">This is you. Your name here should match your Axis Bank profile.</p>}
      </form>
    </Sheet>
  );
}

/**
 * Date in the app's own format ("14 Mar 1988") with a Lucide calendar, over the native picker (opens on tap anywhere),
 * the same pattern as the travel search. Looks and behaves like the kit TextField (44px, label, hint, error ring).
 */
function DateField({ label, value, onChange, min, max, error, hint }: { label: string; value: string; onChange: (v: string) => void; min?: string; max?: string; error?: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="t-body-s font-semibold text-ink-2">
        {label}
      </label>
      <div className={cn('relative flex h-11 items-center gap-2 rounded-md bg-white px-3.5 ring-1 ring-inset transition focus-within:ring-2 focus-within:ring-burgundy', error ? 'ring-2 ring-danger' : 'ring-line-strong')}>
        <span className={cn('min-w-0 flex-1 truncate t-body', value ? 'text-ink' : 'text-ink-3')}>{value ? fmtDate(value) : 'Pick a date'}</span>
        <CalendarDays className="size-[18px] shrink-0 text-ink-3" aria-hidden />
        <input
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          aria-invalid={!!error || undefined}
          onChange={(e) => onChange(e.target.value)}
          onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </div>
      {error ? <p className="t-caption text-danger">{error}</p> : hint ? <p className="t-caption text-ink-3">{hint}</p> : null}
    </div>
  );
}
