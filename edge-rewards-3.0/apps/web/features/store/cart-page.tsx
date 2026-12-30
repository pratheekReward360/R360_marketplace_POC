'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bookmark, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { store } from '@edge/api';
import { defaultShare, fmtDay, fmtINR, fmtNum, fmtSplit, pointsToInr, splitPay } from '@edge/core';
import { apiKey, useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, Coin, Divider, EmptyState, ErrorState, KV, PageHeader, QtyStepper, Rail, Skeleton, Stepper, toast } from '@/components/ui';
import { PayYourWay } from '@/components/commerce/pay-your-way';
import { useAddToCart, useSetCart, useWishlist, useLiveCart, useLiveWallet } from './hooks';
import { OrderTotals } from './checkout-common';
import { Thumb } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { SubHeader } from './ui';
import { nbName } from './text';

type Cart = store.Cart;
type Line = store.CartLine;

export const CHECKOUT_STEPS = ['Cart', 'Address', 'Review & pay'];
/** "Redeem now" skips the cart. */
export const BUY_NOW_STEPS = ['Address', 'Review & pay'];

function recompute(c: Cart): Cart {
  const live = c.lines.filter((l) => l.inStock);
  const points = live.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  return { ...c, count: c.lines.reduce((a, l) => a + l.qty, 0), subtotal: { points, inr: pointsToInr(points) } };
}

export function CartPage() {
  const qc = useQueryClient();
  const key = apiKey(store.getCart);
  const { data: cart, error, refetch } = useLiveCart();
  const { data: w } = useLiveWallet();
  const balance = w?.points ?? 0;
  const setCart = useSetCart();
  const adder = useAddToCart();
  const [share, setShare] = useState<number | null>(null);

  const update = useApiMutation(store.updateCartLine);
  const remove = useApiMutation(store.removeCartLine);
  const save = useApiMutation(store.saveForLater);
  const move = useApiMutation(store.moveToCart);
  const removeSaved = useApiMutation(store.removeSaved);

  const optimistic = (fn: (c: Cart) => Cart) => {
    const prev = qc.getQueryData<Cart>(key);
    if (prev) qc.setQueryData(key, recompute(fn(prev)));
    return () => prev && qc.setQueryData(key, prev);
  };
  const run = async <T,>(p: Promise<Cart>, rollback: () => void, ok?: () => T) => {
    try {
      setCart(await p);
      ok?.();
    } catch (e) {
      rollback();
      toast.error(e instanceof Error ? e.message : 'Something went wrong');
    }
  };

  const setQty = (l: Line, qty: number) => run(update.mutateAsync({ params: { lineId: l.id }, body: { qty } }), optimistic((c) => ({ ...c, lines: c.lines.map((x) => (x.id === l.id ? { ...x, qty } : x)) })));
  const removeLine = (l: Line) =>
    run(
      remove.mutateAsync({ params: { lineId: l.id } }),
      optimistic((c) => ({ ...c, lines: c.lines.filter((x) => x.id !== l.id) })),
      () =>
        toast('Removed from cart', {
          description: l.name,
          action: { label: 'Undo', onClick: () => adder.add({ productId: l.productId, variantId: l.variantId, qty: l.qty }, { toast: false }) },
        }),
    );
  const saveLine = (l: Line) =>
    run(
      save.mutateAsync({ params: { lineId: l.id } }),
      optimistic((c) => ({ ...c, lines: c.lines.filter((x) => x.id !== l.id), saved: [l, ...c.saved] })),
      () => toast('Saved for later', { description: l.name }),
    );
  const moveLine = (l: Line) => run(move.mutateAsync({ params: { lineId: l.id } }), optimistic((c) => ({ ...c, saved: c.saved.filter((x) => x.id !== l.id), lines: [...c.lines, l] })));
  const dropSaved = (l: Line) => run(removeSaved.mutateAsync({ params: { lineId: l.id } }), optimistic((c) => ({ ...c, saved: c.saved.filter((x) => x.id !== l.id) })));

  const total = cart?.subtotal.points ?? 0;
  const eff = share ?? defaultShare(total, balance);
  const split = splitPay(total, balance, eff);
  const blocked = cart?.lines.some((l) => !l.inStock);
  const checkoutHref = `/checkout/address?points=${split.points}`;
  const empty = cart && cart.lines.length === 0;

  return (
    <>
      <PageHeader
        back={{ href: '/store', label: 'Store' }}
        eyebrow="Reward Store"
        lead="Your "
        accent="cart"
        band={!empty}
        sub={cart ? (empty ? 'Nothing here yet.' : `${cart.count} item${cart.count === 1 ? '' : 's'}${cart.deliveryBy ? ` · arriving by ${fmtDay(cart.deliveryBy)}` : ''}`) : ' '}
      >
        {!empty && <Stepper steps={CHECKOUT_STEPS} current={0} className="mt-6 max-w-[560px]" />}
      </PageHeader>

      <div className={cn('container-edge lg:pb-16', empty ? 'pb-16' : 'pb-36 pt-6 lg:pt-8')}>
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !cart ? (
          <CartSkeleton />
        ) : empty ? (
          <EmptyCart saved={cart.saved} onMove={moveLine} onDrop={dropSaved} balance={w?.points} />
        ) : (
          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
            <div className="space-y-6">
              <Card className="divide-y divide-line overflow-hidden">
                <AnimatePresence initial={false}>
                  {cart.lines.map((l) => (
                    <motion.div key={l.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }}>
                      <CartLineRow l={l} onQty={(q) => setQty(l, q)} onRemove={() => removeLine(l)} onSave={() => saveLine(l)} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </Card>
              {cart.saved.length > 0 && <SavedList lines={cart.saved} onMove={moveLine} onDrop={dropSaved} />}
            </div>

            <aside className="mt-6 lg:mt-0">
              <div className="space-y-4 lg:sticky lg:top-[136px]">
                <Card className="p-5 lg:p-6">
                  <p className="mb-2 t-eyebrow text-ink-3">Order summary</p>
                  <OrderTotals count={cart.count} points={total} inr={cart.subtotal.inr} />
                </Card>
                <Card className="p-5 lg:p-6">
                  <PayYourWay bare totalPoints={total} balance={balance} share={eff} onShare={setShare} compact />
                  {blocked ? (
                    <Button size="lg" full className="mt-5 max-lg:hidden" disabled>
                      Checkout
                    </Button>
                  ) : (
                    <Button href={checkoutHref} transitionTypes={['nav-forward']} size="lg" full className="mt-5 max-lg:hidden" trailing={<ArrowRight className="size-5" />}>
                      Checkout · {fmtSplit(split.points, split.inr)}
                    </Button>
                  )}
                  {blocked && <p className="mt-2 t-caption text-danger">Remove items that are out of stock to continue.</p>}
                </Card>
                <p className="flex items-center gap-2 px-1 t-caption text-ink-3">
                  <Truck className="size-4 shrink-0" /> Free delivery on every order. Returns within the window on each product.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Phone: total + split always in view */}
      {cart && !empty && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="t-caption text-ink-3">You pay · {cart.count} item{cart.count === 1 ? '' : 's'}</p>
              <p className="truncate text-[17px] font-bold text-ink">{fmtSplit(split.points, split.inr)}</p>
            </div>
            {blocked ? (
              <Button size="lg" disabled>
                Checkout
              </Button>
            ) : (
              <Button href={checkoutHref} transitionTypes={['nav-forward']} size="lg" trailing={<ArrowRight className="size-5" />}>
                Checkout
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function CartLineRow({ l, onQty, onRemove, onSave }: { l: Line; onQty: (q: number) => void; onRemove: () => void; onSave: () => void }) {
  return (
    <div className="p-4 lg:p-5">
      <div className="flex gap-3.5 lg:gap-5">
        <Link href={l.href} transitionTypes={['nav-forward']} className="shrink-0">
          <Thumb src={l.image} alt={l.name} fit={l.imageFit} size={96} className="max-lg:!size-[76px]" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate t-eyebrow text-ink-3">{l.brand}</p>
              <Link href={l.href} className="mt-0.5 line-clamp-2 t-body-s font-semibold text-ink hover:text-burgundy lg:t-body lg:font-semibold">
                {nbName(l.name)}
              </Link>
              {l.variantLabel && <p className="mt-0.5 t-caption text-ink-2">{l.variantLabel}</p>}
              {/* Phone: price under the name (same as the pay step), so the name gets the full width */}
              <p className="mt-1 flex items-baseline gap-1 lg:hidden">
                <span className="t-num text-[16px] font-bold text-ink">{fmtNum(l.unitPrice.points * l.qty)}</span>
                <span className="text-[12px] font-semibold text-ink-3">pts{l.qty > 1 ? ` · ${fmtNum(l.unitPrice.points)} each` : ''}</span>
              </p>
            </div>
            <div className="shrink-0 text-right max-lg:hidden">
              <p className="flex items-center justify-end gap-1 text-[16px] font-bold text-ink">
                <span className="t-num">{fmtNum(l.unitPrice.points * l.qty)}</span>
                <span className="text-[12px] font-semibold text-ink-3">pts</span>
              </p>
              {l.qty > 1 && <p className="t-micro text-ink-3">{fmtNum(l.unitPrice.points)} each</p>}
            </div>
          </div>
          {l.inStock ? (
            <p className="mt-1.5 flex items-center gap-1.5 t-caption text-ink-2">
              <Truck className="size-3.5 text-burgundy" /> Arrives by {fmtDay(l.deliveryBy)}
            </p>
          ) : (
            <Badge tone="danger" className="mt-2">
              Out of stock
            </Badge>
          )}
          {/* Web: controls sit under the text */}
          <div className="mt-2 max-lg:hidden">
            <LineControls l={l} onQty={onQty} onRemove={onRemove} onSave={onSave} />
          </div>
        </div>
      </div>
      {/* Phone: controls run full width under the item */}
      <div className="mt-3 lg:hidden">
        <LineControls l={l} onQty={onQty} onRemove={onRemove} onSave={onSave} />
      </div>
    </div>
  );
}

function LineControls({ l, onQty, onRemove, onSave }: { l: Line; onQty: (q: number) => void; onRemove: () => void; onSave: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 lg:justify-start lg:gap-4">
      {l.inStock ? <QtyStepper value={l.qty} min={1} max={l.maxQty} onChange={onQty} /> : <span />}
      <span className="flex items-center">
        <button type="button" onClick={onSave} className="inline-flex h-11 items-center gap-1.5 rounded-md px-2.5 text-[14px] font-bold text-ink-2 transition hover:bg-canvas hover:text-burgundy">
          <Bookmark className="size-4" /> <span className="lg:hidden">Save</span>
          <span className="max-lg:hidden">Save for later</span>
        </button>
        <button type="button" onClick={onRemove} className="inline-flex h-11 items-center gap-1.5 rounded-md px-2.5 text-[14px] font-bold text-ink-2 transition hover:bg-canvas hover:text-danger">
          <Trash2 className="size-4" /> Remove
        </button>
      </span>
    </div>
  );
}

function SavedList({ lines, onMove, onDrop }: { lines: Line[]; onMove: (l: Line) => void; onDrop: (l: Line) => void }) {
  return (
    <section>
      <SubHeader title={`Saved for later (${lines.length})`} />
      <Card className="divide-y divide-line">
        {lines.map((l) => (
          <div key={l.id} className="flex items-center gap-3.5 p-4 lg:gap-5 lg:px-5">
            <Link href={l.href} className="shrink-0">
              <Thumb src={l.image} alt={l.name} fit={l.imageFit} size={64} />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={l.href} className="line-clamp-1 t-body-s font-semibold text-ink hover:text-burgundy">
                {nbName(l.name)}
              </Link>
              <p className="t-caption text-ink-3">
                {l.variantLabel ? `${l.variantLabel} · ` : ''}
                {fmtNum(l.unitPrice.points)} pts{!l.inStock && ' · Out of stock'}
              </p>
              <div className="mt-1 flex gap-1 lg:hidden">
                <Button variant="link" size="sm" disabled={!l.inStock} onClick={() => onMove(l)}>
                  Move to cart
                </Button>
                <span className="text-ink-3">·</span>
                <button type="button" onClick={() => onDrop(l)} className="text-[14px] font-bold text-ink-2 hover:text-danger">
                  Remove
                </button>
              </div>
            </div>
            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <Button variant="soft" size="sm" disabled={!l.inStock} onClick={() => onMove(l)}>
                Move to cart
              </Button>
              <button type="button" aria-label={`Remove ${l.name}`} onClick={() => onDrop(l)} className="tap-target grid size-9 place-items-center rounded-md text-ink-3 transition hover:bg-canvas hover:text-danger">
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </Card>
    </section>
  );
}

function EmptyCart({ saved, onMove, onDrop, balance }: { saved: Line[]; onMove: (l: Line) => void; onDrop: (l: Line) => void; balance?: number }) {
  const { data: home } = useApi(store.getHome);
  const wl = useWishlist();
  const adder = useAddToCart();
  const popular = home?.collections.find((c) => c.id === 'bestsellers')?.items;
  const fromWishlist = wl.items?.filter((p) => p.stock !== 'out_of_stock') ?? [];
  const card = (p: store.ProductSummary) => <StoreProductCard key={p.id} p={p} balance={balance} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => adder.add({ productId: p.id, name: p.name })} adding={adder.pendingId === p.id} morph={false} />;
  return (
    <>
      <Card className="mx-auto max-w-[640px]">
        <EmptyState
          icon={<ShoppingBag />}
          title="Your cart is empty"
          body={balance !== undefined ? `You have ${fmtNum(balance)} points to spend. Find something you’ll love.` : 'Find something you’ll love in the Reward Store.'}
          action={
            <Button href="/store" transitionTypes={['nav-back']} size="lg">
              Explore the store
            </Button>
          }
        />
      </Card>
      {saved.length > 0 && (
        <div className="mt-10">
          <SavedList lines={saved} onMove={onMove} onDrop={onDrop} />
        </div>
      )}
      {fromWishlist.length > 0 && (
        <section className="mt-10 lg:mt-14">
          <SubHeader title="From your wishlist" />
          <Rail itemClassName="basis-[44%] sm:basis-[31%] lg:basis-[calc(20%-16px)]">{fromWishlist.map(card)}</Rail>
        </section>
      )}
      <section className="mt-10 lg:mt-14">
        <SubHeader title="Popular right now" />
        <Rail itemClassName="basis-[44%] sm:basis-[31%] lg:basis-[calc(20%-16px)]">{popular ? popular.map(card) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
      </section>
    </>
  );
}

function CartSkeleton() {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
      <Card className="divide-y divide-line">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-4 p-5">
            <Skeleton className="size-[76px] shrink-0 rounded-md lg:size-24" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="mt-3 h-8 w-40" />
            </div>
          </div>
        ))}
      </Card>
      <Skeleton className="mt-6 h-[360px] w-full rounded-lg lg:mt-0" />
    </div>
  );
}
