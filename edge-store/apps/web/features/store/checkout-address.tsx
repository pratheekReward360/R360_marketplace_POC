'use client';

import { MapPinOff, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Address } from '@edge/api';
import { cn } from '@/lib/cn';
import { Badge, Button, EmptyState, RadioList, Skeleton } from '@/components/ui';
import { AddressSheet } from './address-sheet';
import { SummarySkeleton } from './checkout-common';

/** Saved addresses inside the pay page: pick one, edit one or add a new one. */
export function AddressPicker({ addresses, selected, onSelect, warning, focusChosen }: { /** Opened with "Change": the focus moves to the chosen address. */ focusChosen?: boolean; addresses?: Address[]; selected: string | null; onSelect: (id: string) => void; warning?: string | null }) {
  const [sheet, setSheet] = useState<{ open: boolean; editing: Address | null }>({ open: false, editing: null });
  return (
    <>
      {!addresses ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-[124px] w-full rounded-lg" />
          ))}
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState icon={<MapPinOff />} title="No saved addresses yet" action={<Button onClick={() => setSheet({ open: true, editing: null })}>Add an address</Button>} />
      ) : (
        <RadioList browse aria-label="Delivery address" className="space-y-3">
          {addresses.map((a) => (
            <AddressOption key={a.id} a={a} on={a.id === selected} autoFocus={!!focusChosen && a.id === selected} onSelect={() => onSelect(a.id)} onEdit={() => setSheet({ open: true, editing: a })} warning={a.id === selected ? (warning ?? null) : null} />
          ))}
          <button type="button" onClick={() => setSheet({ open: true, editing: null })} className="flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong py-4 text-[15px] font-bold text-burgundy transition hover:border-burgundy hover:bg-blush">
            <Plus className="size-5" /> Add a new address
          </button>
        </RadioList>
      )}
      <AddressSheet open={sheet.open} onOpenChange={(open) => setSheet((x) => ({ ...x, open }))} editing={sheet.editing} makeDefault={!addresses?.length} onSaved={(a) => onSelect(a.id)} />
    </>
  );
}

function AddressOption({ a, on, autoFocus, onSelect, onEdit, warning }: { a: Address; on: boolean; autoFocus: boolean; onSelect: () => void; onEdit: () => void; warning: string | null }) {
  return (
    <div className={cn('relative rounded-lg bg-white shadow-card ring-inset transition', on ? 'bg-blush ring-2 ring-burgundy' : 'ring-1 ring-line hover:ring-line-strong')}>
      <button type="button" role="radio" aria-checked={on} autoFocus={autoFocus} onClick={onSelect} className="flex w-full items-start gap-3.5 p-4 text-left lg:p-5">
        <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ring-inset', on ? 'ring-2 ring-burgundy' : 'ring-2 ring-line-strong')}>{on && <span className="size-2.5 rounded-full bg-burgundy" />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 pr-16">
            <span className="min-w-0 max-w-full t-body font-bold text-ink">{a.name}</span>
            <Badge tone="brand">{a.label}</Badge>
          </span>
          <span className="mt-1 block t-body-s text-ink-2">
            {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
            <br />
            {a.city}, {a.state} {a.pincode}
          </span>
          <span className="mt-1 block t-caption text-ink-3">
            Mobile +91 {a.phone.replace(/(\d{5})(\d{5})/, '$1 $2')}
            {a.isDefault && <span className="font-semibold text-ink-2"> · Default</span>}
          </span>
          {warning && <span className="mt-2 block t-body-s font-semibold text-danger">{warning}</span>}
        </span>
      </button>
      <button type="button" onClick={onEdit} aria-label={`Edit ${a.label} address`} className="absolute right-2 top-2 h-11 rounded-md px-3 text-[14px] font-bold text-burgundy transition hover:bg-blush lg:right-3 lg:top-3">
        Edit
      </button>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="container-edge pt-6 lg:pt-10">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-3 h-10 w-80" />
      <div className="mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
        <div className="space-y-3">
          <Skeleton className="h-[124px] w-full rounded-lg" />
          <Skeleton className="h-[124px] w-full rounded-lg" />
        </div>
        <SummarySkeleton />
      </div>
    </div>
  );
}
