'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Briefcase, Home, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { account, call, type Address } from '@edge/api';
import { useApi, useApiMutation, useInvalidate } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, toast } from '@/components/ui';
import { AddressSheet } from '@/features/store/address-sheet';
import { AccountLayout } from './layout';
import { ActionBar, RowAction } from './row-action';

const LABEL_ICON = { Home, Work: Briefcase, Other: MapPin };

/** "9820043210" → "+91 98200 43210" */
const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
};

export function AddressesPage() {
  const { data, isPending, error, refetch } = useApi(account.listAddresses);
  const invalidate = useInvalidate();
  const [editing, setEditing] = useState<{ open: boolean; address: Address | null }>({ open: false, address: null });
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
      phoneTitle="Addresses"
      phoneActions={[{ icon: <Plus />, label: 'Add address', onClick: () => setEditing({ open: true, address: null }) }]}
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
          <EmptyState icon={<MapPin />} title="No saved addresses" body="Add one now and checkout gets one step shorter." action={<Button onClick={() => setEditing({ open: true, address: null })}>Add address</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
          <AnimatePresence initial={false}>
            {sorted.map((a) => {
              const Icon = LABEL_ICON[a.label];
              return (
                <motion.div key={a.id} layout className="min-w-0" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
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
                      <RowAction icon={<Pencil />} onClick={() => setEditing({ open: true, address: a })}>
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
            onClick={() => setEditing({ open: true, address: null })}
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
      <AddressSheet open={editing.open} onOpenChange={(open) => setEditing((x) => ({ ...x, open }))} editing={editing.address} makeDefault={!list.length} saveLabel="Save address" />
    </AccountLayout>
  );
}

const stripId = ({ id, ...rest }: Address): Omit<Address, 'id'> => {
  void id;
  return rest;
};
