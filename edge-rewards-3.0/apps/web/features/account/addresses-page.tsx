'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Briefcase, Home, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { account, call, type Address } from '@edge/api';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Checkbox, EmptyState, ErrorState, Segmented, Select, Sheet, Skeleton, TextField, toast } from '@/components/ui';
import { AccountLayout } from './layout';
import { ActionBar, RowAction } from './row-action';

type Input = Omit<Address, 'id'>;
const EMPTY: Input = { label: 'Home', name: 'Aarav Kapoor', phone: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', isDefault: false };

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

/** A few pincode prefixes so city and state fill themselves in (the real app calls a pincode API). */
const PIN: [string, string, string][] = [
  ['4110', 'Pune', 'Maharashtra'],
  ['400', 'Mumbai', 'Maharashtra'],
  ['110', 'New Delhi', 'Delhi'],
  ['560', 'Bengaluru', 'Karnataka'],
  ['600', 'Chennai', 'Tamil Nadu'],
  ['500', 'Hyderabad', 'Telangana'],
  ['700', 'Kolkata', 'West Bengal'],
  ['122', 'Gurugram', 'Haryana'],
  ['201', 'Noida', 'Uttar Pradesh'],
  ['380', 'Ahmedabad', 'Gujarat'],
  ['302', 'Jaipur', 'Rajasthan'],
  ['403', 'Panaji', 'Goa'],
  ['682', 'Kochi', 'Kerala'],
  ['160', 'Chandigarh', 'Chandigarh'],
];

const LABEL_ICON = { Home, Work: Briefcase, Other: MapPin };

/** "9820043210" → "+91 98200 43210" */
const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
};

function validate(a: Input) {
  const e: Partial<Record<keyof Input, string>> = {};
  if (a.name.trim().length < 2) e.name = 'Enter the name of the person receiving it';
  if (!/^[6-9]\d{9}$/.test(a.phone.replace(/\D/g, ''))) e.phone = 'Enter a 10-digit Indian mobile number';
  if (!/^\d{6}$/.test(a.pincode)) e.pincode = 'Enter a 6-digit pincode';
  if (a.line1.trim().length < 3) e.line1 = 'Enter the flat, house or building';
  if (a.city.trim().length < 2) e.city = 'Enter the city';
  if (!a.state) e.state = 'Pick a state';
  return e;
}

export function AddressesPage() {
  const { data, isPending, error, refetch } = useApi(account.listAddresses);
  const invalidate = useInvalidate();
  const [editing, setEditing] = useState<{ id: string | null; value: Input } | null>(null);
  const setDefault = useApiMutation(account.updateAddress, { invalidates: [account.listAddresses], onSuccess: () => toast.success('Default address updated') });
  const remove = useApiMutation(account.deleteAddress, { invalidates: [account.listAddresses] });

  const onDelete = (a: Address) => {
    const { id, ...rest } = a;
    remove.mutate(
      { params: { id } },
      {
        onSuccess: () =>
          toast('Address deleted', {
            action: {
              label: 'Undo',
              onClick: async () => {
                await call(account.createAddress, { body: rest });
                await invalidate(account.listAddresses);
              },
            },
          }),
      },
    );
  };

  const list = data ?? [];
  const sorted = [...list].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  return (
    <AccountLayout
      lead="Your "
      accent="addresses"
      sub="Where we deliver Reward Store orders."
      phoneTitle="Addresses"
      phoneActions={[{ icon: <Plus />, label: 'Add address', onClick: () => setEditing({ id: null, value: { ...EMPTY, isDefault: list.length === 0 } }) }]}
    >
      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[196px] rounded-lg" />
          ))}
        </div>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<MapPin />} title="No saved addresses" body="Add one now and checkout gets one step shorter." action={<Button onClick={() => setEditing({ id: null, value: { ...EMPTY, isDefault: true } })}>Add address</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
          <AnimatePresence initial={false}>
            {sorted.map((a) => {
              const Icon = LABEL_ICON[a.label];
              return (
                <motion.div key={a.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
                  <Card className={cn('flex h-full flex-col p-5', a.isDefault && 'ring-2 ring-burgundy/70')}>
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-9 place-items-center rounded-full bg-blush text-burgundy">
                        <Icon className="size-[18px]" />
                      </span>
                      <p className="t-h4 text-ink">{a.label}</p>
                      {a.isDefault && <Badge>Default</Badge>}
                    </div>
                    <p className="mt-3 t-body font-semibold text-ink">{a.name}</p>
                    <p className="mt-0.5 t-body-s text-ink-2">
                      {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
                      <br />
                      {a.city}, {a.state} {a.pincode}
                    </p>
                    <p className="mt-1 t-body-s text-ink-2">{fmtPhone(a.phone)}</p>
                    <ActionBar className="mt-4">
                      <RowAction icon={<Pencil />} onClick={() => setEditing({ id: a.id, value: { ...EMPTY, ...a } })}>
                        Edit
                      </RowAction>
                      <RowAction icon={<Trash2 />} danger onClick={() => onDelete(a)} disabled={remove.isPending}>
                        Delete
                      </RowAction>
                      {!a.isDefault && (
                        <RowAction className="ml-auto" onClick={() => setDefault.mutate({ params: { id: a.id }, body: { ...stripId(a), isDefault: true } })}>
                          Set as default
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
            onClick={() => setEditing({ id: null, value: { ...EMPTY } })}
            className={cn(
              'hidden items-center justify-center gap-3 rounded-lg border-2 border-dashed border-line-strong text-burgundy transition hover:border-burgundy hover:bg-blush/40 lg:flex',
              // With an even number of cards the tile becomes a slim full-width row instead of a lone half.
              sorted.length % 2 === 0 ? 'min-h-[72px] flex-row lg:col-span-2' : 'min-h-[160px] flex-col',
            )}
          >
            <span className="grid size-11 place-items-center rounded-full bg-blush">
              <Plus className="size-5" />
            </span>
            <span className="t-body font-bold">Add a new address</span>
          </button>
        </div>
      )}
      <AddressSheet editing={editing} onClose={() => setEditing(null)} />
    </AccountLayout>
  );
}

const stripId = ({ id, ...rest }: Address): Input => {
  void id;
  return rest;
};

function AddressSheet({ editing, onClose }: { editing: { id: string | null; value: Input } | null; onClose: () => void }) {
  const [a, setA] = useState<Input>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Input, string>>>({});
  const [openFor, setOpenFor] = useState<typeof editing>(null);
  // Reset the form whenever a new edit starts.
  if (editing !== openFor) {
    setOpenFor(editing);
    if (editing) {
      setA(editing.value);
      setErrors({});
    }
  }
  const create = useApiMutation(account.createAddress, { invalidates: [account.listAddresses] });
  const update = useApiMutation(account.updateAddress, { invalidates: [account.listAddresses] });
  const busy = create.isPending || update.isPending;

  const set = <K extends keyof Input>(k: K, v: Input[K]) => {
    setA((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const onPin = (v: string) => {
    const pin = v.replace(/\D/g, '').slice(0, 6);
    set('pincode', pin);
    if (pin.length === 6) {
      const hit = PIN.find(([p]) => pin.startsWith(p));
      if (hit) {
        setA((x) => ({ ...x, pincode: pin, city: x.city || hit[1], state: x.state || hit[2] }));
        setErrors((e) => ({ ...e, pincode: undefined, city: undefined, state: undefined }));
      }
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate(a);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = { ...a, phone: a.phone.replace(/\D/g, ''), line2: a.line2 || undefined, landmark: a.landmark || undefined };
    const done = { onSuccess: () => (toast.success(editing?.id ? 'Address updated' : 'Address added'), onClose()), onError: (err: Error) => toast.error(err.message) };
    if (editing?.id) update.mutate({ params: { id: editing.id }, body }, done);
    else create.mutate({ body }, done);
  };

  return (
    <Sheet
      open={!!editing}
      onOpenChange={(v) => !v && onClose()}
      title={editing?.id ? 'Edit address' : 'Add an address'}
      description="We deliver Reward Store orders across India."
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1 lg:flex-none">
            Cancel
          </Button>
          <Button type="submit" form="address-form" loading={busy} className="flex-1">
            {editing?.id ? 'Save changes' : 'Save address'}
          </Button>
        </div>
      }
    >
      <form id="address-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Segmented
          options={(['Home', 'Work', 'Other'] as const).map((v) => ({ value: v, label: v }))}
          value={a.label}
          onChange={(v) => set('label', v)}
          className="self-start"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" autoComplete="name" value={a.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
          <TextField label="Mobile number" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={a.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} error={errors.phone} prefix="+91" placeholder="10-digit mobile number" />
        </div>
        <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)_minmax(0,1fr)]">
          <TextField label="Pincode" inputMode="numeric" autoComplete="postal-code" placeholder="6 digits" value={a.pincode} onChange={(e) => onPin(e.target.value)} error={errors.pincode} />
          <TextField label="City" autoComplete="address-level2" value={a.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
          <Select label="State" value={a.state} onChange={(e) => set('state', e.target.value)} error={errors.state} options={[{ value: '', label: 'Pick a state' }, ...STATES.map((s) => ({ value: s, label: s }))]} />
        </div>
        <TextField label="Flat, house, building" autoComplete="address-line1" value={a.line1} onChange={(e) => set('line1', e.target.value)} error={errors.line1} />
        <TextField label="Area, street (optional)" autoComplete="address-line2" value={a.line2 ?? ''} onChange={(e) => set('line2', e.target.value)} />
        <TextField label="Landmark (optional)" value={a.landmark ?? ''} onChange={(e) => set('landmark', e.target.value)} />
        <Checkbox checked={a.isDefault} onChange={(v) => set('isDefault', v)} label="Make this my default address" sub="Used first at checkout" />
      </form>
    </Sheet>
  );
}
