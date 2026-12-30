'use client';

import { useState } from 'react';
import { account, store, type Address } from '@edge/api';
import { useApiMutation } from '@/lib/api';
import { Button, Checkbox, Segmented, Select, Sheet, TextField, toast } from '@/components/ui';

const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

/** Fill city and state from the first digits of common pincodes. */
const PIN_HINTS: [string, string, string][] = [
  ['400', 'Mumbai', 'Maharashtra'],
  ['411', 'Pune', 'Maharashtra'],
  ['110', 'New Delhi', 'Delhi'],
  ['122', 'Gurugram', 'Haryana'],
  ['201', 'Noida', 'Uttar Pradesh'],
  ['560', 'Bengaluru', 'Karnataka'],
  ['600', 'Chennai', 'Tamil Nadu'],
  ['700', 'Kolkata', 'West Bengal'],
  ['500', 'Hyderabad', 'Telangana'],
  ['380', 'Ahmedabad', 'Gujarat'],
  ['302', 'Jaipur', 'Rajasthan'],
  ['682', 'Kochi', 'Kerala'],
  ['403', 'Goa', 'Goa'],
];

type Form = { label: 'Home' | 'Work' | 'Other'; name: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string; isDefault: boolean };
const blank: Form = { label: 'Home', name: '', phone: '', line1: '', line2: '', landmark: '', city: '', state: '', pincode: '', isDefault: false };

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.name.trim().length < 2) e.name = 'Enter the full name';
  if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Enter a 10-digit mobile number';
  if (f.line1.trim().length < 3) e.line1 = 'Enter the flat, house or building';
  if (!/^[1-9]\d{5}$/.test(f.pincode)) e.pincode = 'Enter a valid 6-digit pincode';
  if (f.city.trim().length < 2) e.city = 'Enter the city';
  if (!f.state) e.state = 'Pick a state';
  return e;
}

/** Add or edit a delivery address (account.createAddress / updateAddress). */
export function AddressSheet({ open, onOpenChange, editing, onSaved, makeDefault, saveLabel = 'Save and deliver here' }: { open: boolean; onOpenChange: (v: boolean) => void; editing: Address | null; onSaved?: (a: Address) => void; makeDefault?: boolean; saveLabel?: string }) {
  const [f, setF] = useState<Form>(blank);
  const [touched, setTouched] = useState(false);
  const [was, setWas] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  if (open !== was.open || (editing?.id ?? null) !== was.id) {
    setWas({ open, id: editing?.id ?? null });
    if (open) {
      setTouched(false);
      setF(editing ? { label: editing.label, name: editing.name, phone: editing.phone, line1: editing.line1, line2: editing.line2 ?? '', landmark: editing.landmark ?? '', city: editing.city, state: editing.state, pincode: editing.pincode, isDefault: editing.isDefault } : { ...blank, name: 'Aarav Kapoor', phone: '9820043210', isDefault: !!makeDefault });
    }
  }
  const create = useApiMutation(account.createAddress, { invalidates: [account.listAddresses, store.getQuote] });
  const update = useApiMutation(account.updateAddress, { invalidates: [account.listAddresses, store.getQuote] });
  const errors = validate(f);
  const err = (k: keyof Form) => (touched ? errors[k] : undefined);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    setTouched(true);
    if (Object.keys(errors).length) return;
    const body = { ...f, line2: f.line2 || undefined, landmark: f.landmark || undefined };
    try {
      const a = editing ? await update.mutateAsync({ params: { id: editing.id }, body }) : await create.mutateAsync({ body });
      toast.success(editing ? 'Address updated' : 'Address added');
      onSaved?.(a);
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not save the address');
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Edit address' : 'Add a new address'}
      description="We’ll deliver here and call this number if we need directions."
      footer={
        <Button size="lg" full loading={create.isPending || update.isPending} onClick={submit}>
          {editing ? 'Save changes' : saveLabel}
        </Button>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div>
          <p className="mb-2 t-body-s font-semibold text-ink-2">Save as</p>
          <Segmented value={f.label} onChange={(v) => set('label', v)} options={(['Home', 'Work', 'Other'] as const).map((v) => ({ value: v, label: v }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" autoComplete="name" value={f.name} onChange={(e) => set('name', e.target.value)} error={err('name')} />
          <TextField label="Mobile number" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={f.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, ''))} error={err('phone')} leading={<span className="text-[15px] text-ink-2">+91</span>} />
        </div>
        <TextField label="Flat, house no., building" autoComplete="address-line1" value={f.line1} onChange={(e) => set('line1', e.target.value)} error={err('line1')} />
        <TextField label="Area, street, sector (optional)" autoComplete="address-line2" value={f.line2} onChange={(e) => set('line2', e.target.value)} />
        <TextField label="Landmark (optional)" value={f.landmark} onChange={(e) => set('landmark', e.target.value)} />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Pincode"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={6}
            value={f.pincode}
            error={err('pincode')}
            onChange={(e) => {
              const pin = e.target.value.replace(/\D/g, '');
              const hint = pin.length >= 3 ? PIN_HINTS.find(([p]) => pin.startsWith(p)) : undefined;
              setF((x) => ({ ...x, pincode: pin, ...(hint && (!x.city || PIN_HINTS.some(([, city]) => city === x.city)) ? { city: hint[1], state: hint[2] } : {}) }));
            }}
          />
          <TextField label="City" autoComplete="address-level2" value={f.city} onChange={(e) => set('city', e.target.value)} error={err('city')} />
        </div>
        <Select label="State" value={f.state} onChange={(e) => set('state', e.target.value)} error={err('state')} options={[{ value: '', label: 'Pick a state' }, ...STATES.map((s) => ({ value: s, label: s }))]} />
        <Checkbox checked={f.isDefault} onChange={(v) => set('isDefault', v)} label="Make this my default address" sub="Used for delivery estimates across the store" />
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
