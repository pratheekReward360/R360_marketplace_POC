'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, Plus, Scale, X } from 'lucide-react';
import { store } from '@edge/api';
import { fmtINR, fmtNum } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { createLocalStore } from '@/lib/local-store';
import { Button, Coin, EmptyState, ErrorState, PageHeader, Skeleton, toast } from '@/components/ui';
import { useAddToCart } from './hooks';
import { StoreImage, Thumb } from './media';
import { nbName } from './text';
import { CartFloat, useStorePhoneActions } from './ui';


type Pick = { /** the department it was picked in */ at?: string; id: string; name: string; src: string; fit: 'cover' | 'contain' };
const MOST = 4;
const picks = createLocalStore<Pick[]>('edgestore.compare', [], (v): v is Pick[] => Array.isArray(v) && v.every((x) => typeof x?.id === 'string' && typeof x?.src === 'string'));
const usePicks = picks.use;

function toggle(p: store.ProductSummary) {
  const now = picks.get();
  if (now.some((x) => x.id === p.id)) return picks.set(now.filter((x) => x.id !== p.id));
  if (now.length >= MOST) return void toast.error(`You can compare ${MOST} products at a time`);
  picks.set([...now, { at: p.category, id: p.id, name: p.name, src: p.image.src, fit: p.image.fit }]);
}

/** Kinds that are chosen by setting numbers side by side. */
export const COMPARED = new Set<store.ShelfType>(['compared', 'sized', 'for-a-job']);

/** "Compare" on a card or a product page. */
export function CompareToggle({ p, link, className }: { p: store.ProductSummary; /** also show the way to the comparison */ link?: boolean; className?: string }) {
  const all = usePicks();
  const on = all.some((x) => x.id === p.id);
  const button = (
    <button type="button" role="checkbox" aria-checked={on} aria-label={`Compare ${p.name}`} onClick={() => toggle(p)} className={cn('group/cmp flex min-h-11 items-center gap-2 text-[14px] font-semibold text-ink-2 hover:text-burgundy', className)}>
      <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded-[6px] transition', on ? 'bg-burgundy' : 'bg-white ring-1 ring-inset ring-line-strong group-hover/cmp:ring-ink-3')}>
        {on && <Check className="size-3.5 text-white" strokeWidth={3} />}
      </span>
      Compare
    </button>
  );
  if (!link) return button;
  return (
    <span className="flex items-center gap-3">
      {button}
      {on && all.length > 1 && (
        <Link href="/store/compare" transitionTypes={['nav-forward']} className="flex min-h-11 items-center text-[14px] font-bold text-burgundy hover:underline">
          See {all.length} side by side
        </Link>
      )}
    </span>
  );
}

/** The products picked so far. Stays at the bottom of lists until the member compares them or clears it. */
export function CompareTray() {
  const items = usePicks();
  const pathname = usePathname();
  // Only where the picks came from: headphones do not follow the member to the books.
  if (!items.length || !items.some((x) => pathname === '/store/c/all' || pathname === `/store/c/${x.at}`)) return null;
  return (
    <div role="region" aria-label="Compare" className="fixed inset-x-0 bottom-(--floor) z-[45] border-t border-line bg-white pb-[calc(12px+var(--safe-b))] pt-3 shadow-[0_-8px_24px_-12px_rgb(74_10_38/.18)] lg:pb-3">
      <div className="container-edge flex items-center gap-3">
        <ul className="flex min-w-0 flex-1 gap-2.5">
          {items.map((p) => (
            <li key={p.id} className="relative">
              <Thumb src={p.src} alt={p.name} fit={p.fit} size={48} />
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => picks.set(items.filter((x) => x.id !== p.id))} className="absolute -right-3 -top-3 grid size-8 place-items-center">
                <span className="grid size-5 place-items-center rounded-full bg-ink text-white ring-2 ring-white">
                  <X className="size-3" strokeWidth={3} />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => picks.set([])} className="min-h-11 px-2 text-[14px] font-bold text-burgundy hover:underline max-[389px]:hidden">
          Clear
        </button>
        {items.length > 1 ? (
          <Button href="/store/compare" transitionTypes={['nav-forward']}>
            Compare {items.length}
          </Button>
        ) : (
          <Button disabled>Pick 1 more</Button>
        )}
      </div>
    </div>
  );
}

/** Side by side: price, delivery, returns, then every specification any of them has. */
export function ComparePage() {
  const items = usePicks();
  const ids = items.map((x) => x.id);
  const { data, error, refetch } = useApi(store.getProducts, { query: { ids: ids.join(',') } }, { enabled: ids.length > 0, placeholderData: (prev) => prev });
  const cart = useAddToCart();
  const phoneActions = useStorePhoneActions();
  const list = data?.filter((p) => ids.includes(p.id));
  const labels = [...new Set(list?.flatMap((p) => p.specs.map((s) => s.label)) ?? [])].filter((l) => l !== 'Brand' && l !== 'Warranty');
  const rows: [string, (p: store.Product) => string][] = [
    ['Brand', (p) => p.brand],
    ['Delivery', (p) => (p.stock === 'out_of_stock' ? 'Out of stock' : `In ${p.deliveryDays} days`)],
    ['Returns', (p) => (p.returnDays ? `${p.returnDays} days` : 'Not returnable')],
    ['Warranty', (p) => p.warranty ?? '–'],
    ...labels.map((l): [string, (p: store.Product) => string] => [l, (p) => p.specs.find((s) => s.label === l)?.value ?? '–']),
  ];
  const back = list?.[0]?.path.at(-1);
  return (
    <>
      <PageHeader back={back ? { href: back.href, label: back.name } : { href: '/store', label: 'Store' }} lead="Compare " accent="side by side" phoneTitle="Compare" band phoneActions={phoneActions} />
      <div className="container-edge pb-28 lg:pb-12 lg:pt-7">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !ids.length ? (
          <EmptyState icon={<Scale />} title="Nothing to compare yet" body="Tick “Compare” on two or more products." action={<Button href="/store/categories">Browse the store</Button>} />
        ) : !list ? (
          <Skeleton className="h-[480px] w-full rounded-lg" />
        ) : (
          <div className="no-scrollbar -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            <table className="w-full table-fixed border-collapse" style={{ minWidth: list.length > 2 ? list.length * 158 : undefined }}>
              <caption className="sr-only">Products side by side</caption>
              <colgroup>
                <col className="w-0 lg:w-[180px]" />
              </colgroup>
              <thead>
                <tr className="align-top">
                  <td className="p-0" />
                  {list.map((p) => (
                    <th key={p.id} scope="col" className="px-1.5 pb-4 text-left font-normal lg:px-3">
                      <div className="relative max-w-[260px]">
                        <Link href={p.href} transitionTypes={['nav-forward']} className="group block">
                          <StoreImage src={p.image.src} alt="" fit={p.image.fit} sizes="(min-width:1024px) 260px, 45vw" className="rounded-lg border border-line" />
                          <span className="mt-3 line-clamp-3 min-h-[60px] t-body-s font-bold text-ink group-hover:text-burgundy">{nbName(p.name)}</span>
                        </Link>
                        <button type="button" aria-label={`Remove ${p.name}`} onClick={() => picks.set(items.filter((x) => x.id !== p.id))} className="absolute right-0 top-0 grid size-11 place-items-center text-ink-2 hover:text-burgundy">
                          <span className="grid size-8 place-items-center rounded-full bg-white ring-1 ring-inset ring-line">
                            <X className="size-4" />
                          </span>
                        </button>
                        <p className="mt-2 flex items-center gap-1.5 t-num text-[16px] font-bold text-ink">
                          <Coin size={16} /> {fmtNum(p.price.points)}
                        </p>
                        <p className="t-num t-caption text-ink-3">or {fmtINR(p.price.inr)}</p>
                        <div className="mt-3">
                          {p.stock === 'out_of_stock' ? (
                            <Button variant="secondary" size="sm" full disabled>
                              Out of stock
                            </Button>
                          ) : p.requiresChoice ? (
                            <Button variant="soft" size="sm" full href={p.href} transitionTypes={['nav-forward']}>
                              Choose size
                            </Button>
                          ) : (
                            <Button variant="soft" size="sm" full loading={cart.pendingId === p.id} onClick={() => cart.add({ productId: p.id, name: p.name })}>
                              Add to cart
                            </Button>
                          )}
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              {rows.map(([label, of]) => {
                const values = list.map(of);
                const same = values.length > 1 && values.every((v) => v === values[0]);
                return (
                  <tbody key={label} className="border-t border-line">
                    {/* phone: the label sits above its values */}
                    <tr className="lg:hidden" aria-hidden>
                      <td />
                      <td colSpan={list.length} className="px-1.5 pt-3 t-micro font-semibold text-ink-3">
                        {label}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <th scope="row" className="p-0 text-left font-normal lg:py-3.5 lg:pr-4">
                        <span className="block t-body-s text-ink-3 max-lg:sr-only">{label}</span>
                      </th>
                      {values.map((v, i) => (
                        <td key={list[i]!.id} className={cn('break-words px-1.5 pb-3 pt-1 t-body-s lg:px-3 lg:py-3.5', same ? 'text-ink-2' : 'font-semibold text-ink')}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
        {list && ids.length < MOST && (
          <div className="mt-6 flex justify-center">
            <Button variant="secondary" href={back?.href ?? '/store/categories'} transitionTypes={['nav-back']} leading={<Plus className="size-4" />}>
              Add another
            </Button>
          </div>
        )}
      </div>
      <CartFloat />
    </>
  );
}
