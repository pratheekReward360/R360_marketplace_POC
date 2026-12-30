'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Bookmark, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { store } from '@edge/api';
import { fmtDay, fmtINR, fmtNum, fmtSplit, pointsToInr, splitPay } from '@edge/core';
import { apiKey, useApi, useApiMutation } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, QtyStepper, Rail, Skeleton, toast } from '@/components/ui';
import { PayYourWay } from '@/components/commerce/pay-your-way';
import { CouponRow } from './coupon';
import { CashPartOffers } from './price-block';
import { useAddToCart, useCartPoints, useSetCart, useWishlist, useLiveCart, useLiveWallet } from './hooks';
import { OrderTotals } from './checkout-common';
import { Thumb } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { SubHeader } from './ui';
import { nbName } from './text';

type Cart = store.Cart;
type Line = store.CartLine;

function recompute(c: Cart): Cart {
  const live = c.lines.filter((l) => l.inStock);
  const points = live.reduce((a, l) => a + l.unitPrice.points * l.qty, 0);
  // The coupon is worked out by the back end; keep the last value until its answer is in.
  const total = Math.max(0, points - (c.coupon?.discount.points ?? 0));
  return { ...c, count: c.lines.reduce((a, l) => a + l.qty, 0), subtotal: { points, inr: pointsToInr(points) }, total: { points: total, inr: pointsToInr(total) } };
}

export function CartPage() {
  const qc = useQueryClient();
  const key = apiKey(store.getCart);
  const { data: cart, error, refetch } = useLiveCart();
  const { data: w } = useLiveWallet();
  const balance = w?.points ?? 0;
  const setCart = useSetCart();
  const adder = useAddToCart();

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

  const use = useCartPoints();
  const total = cart?.total.points ?? 0;
  const eff = total ? use.points / total : 0;
  const split = splitPay(total, balance, eff);
  const blocked = cart?.lines.some((l) => !l.inStock);
  const checkoutHref = `/checkout/pay?points=${split.points}`;
  const empty = cart && cart.lines.length === 0;

  return (
    <>
      <PageHeader
        back={{ href: '/store', label: 'Store' }}
        lead="Your "
        accent="cart"
        band
      />

      <div className={cn('container-edge lg:pb-12 lg:pt-7', empty ? 'pb-16' : 'pb-36 pt-6')}>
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
              <CartIdeas inCart={cart.lines.map((l) => l.productId)} className="pt-4 max-lg:hidden" itemClassName="basis-[calc(25%-15px)]" />
            </div>

            <aside className="mt-6 lg:mt-0">
              <div className="space-y-4 lg:sticky lg:top-[161px]">
                <Card className="p-5 lg:p-6">
                  <p className="mb-2 t-eyebrow text-ink-3">Order summary</p>
                  <OrderTotals count={cart.count} subtotal={cart.subtotal} coupon={cart.coupon} total={cart.total} />
                  <CouponRow applied={cart.coupon} className="mt-4" />
                </Card>
                <Card className="p-5 lg:p-6">
                  <PayYourWay bare totalPoints={total} balance={balance} share={eff} onShare={(s) => use.set(splitPay(total, balance, s).points)} />
                  {w && <CashPartOffers inr={split.inr} className="mt-4 border-t border-line pt-4" />}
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
              </div>
            </aside>
            <CartIdeas inCart={cart.lines.map((l) => l.productId)} className="mt-10 lg:hidden" itemClassName="basis-[47%] sm:basis-[31%]" />
          </div>
        )}
      </div>

      {/* Phone: total + split always in view */}
      {cart && !empty && (
        <div className="fixed inset-x-0 bottom-(--floor) z-40 border-t border-line bg-white px-4 pb-[calc(12px+var(--safe-b))] pt-3 shadow-[0_-8px_24px_-12px_rgb(74_10_38/.18)] lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="t-caption text-ink-3">You pay · {cart.count} item{cart.count === 1 ? '' : 's'}</p>
              <p className="truncate text-[17px] font-bold text-ink max-[379px]:text-[15px]">{fmtSplit(split.points, split.inr)}</p>
            </div>
            {blocked ? (
              <Button size="lg" disabled>
                Checkout
              </Button>
            ) : (
              <Button href={checkoutHref} transitionTypes={['nav-forward']} size="lg" trailing={<ArrowRight className="size-5 max-[379px]:hidden" />}>
                Checkout
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Picks that are not in the cart yet. */
function CartIdeas({ inCart, className, itemClassName }: { inCart: string[]; className?: string; itemClassName: string }) {
  const { data: home, error } = useApi(store.getHome);
  const wl = useWishlist();
  const adder = useAddToCart();
  const items = home?.collections.find((c) => c.id === 'bestsellers')?.items.filter((p) => !inCart.includes(p.id));
  // An aside: the cart works without it, so it steps away when it cannot load.
  if (error || (items && !items.length)) return null;
  return (
    <section className={className}>
      <SubHeader title="Our picks" />
      {/* no arrows: they would sit under the order summary */}
      <Rail itemClassName={itemClassName} arrows={false}>
        {items
          ? items.map((p) => <StoreProductCard key={p.id} p={p} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => adder.add({ productId: p.id, name: p.name })} adding={adder.pendingId === p.id} morph={false} />)
          : Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </Rail>
    </section>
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
              <Link href={l.href} className="relative max-lg:tap mt-0.5 block t-body-s font-semibold text-ink hover:text-burgundy lg:t-body lg:font-semibold">
                <span className="line-clamp-2">{nbName(l.name)}</span>
              </Link>
              {l.variantLabel && <p className="mt-0.5 t-caption text-ink-2">{l.variantLabel}</p>}
              {/* Phone: price under the name (same as the pay step), so the name gets the full width */}
              <p className="mt-1 flex items-baseline gap-1 lg:hidden">
                <span className="t-num text-[16px] font-bold text-ink">{fmtNum(l.unitPrice.points * l.qty)}</span>
                <span className="text-[12px] font-semibold text-ink-3">pts · or {fmtINR(l.unitPrice.inr * l.qty)}</span>
              </p>
            </div>
            <div className="shrink-0 text-right max-lg:hidden">
              <p className="flex items-center justify-end gap-1 text-[16px] font-bold text-ink">
                <span className="t-num">{fmtNum(l.unitPrice.points * l.qty)}</span>
                <span className="text-[12px] font-semibold text-ink-3">pts</span>
              </p>
              <p className="t-micro text-ink-3">or {fmtINR(l.unitPrice.inr * l.qty)}{l.qty > 1 ? ` · ${fmtNum(l.unitPrice.points)} pts each` : ''}</p>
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
    <div className="flex items-center justify-between gap-2 lg:justify-start lg:gap-4">
      {l.inStock ? <QtyStepper label={l.name} value={l.qty} min={1} max={l.maxQty} onChange={onQty} /> : <span />}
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
                {fmtNum(l.unitPrice.points)} pts or {fmtINR(l.unitPrice.inr)}{!l.inStock && ' · Out of stock'}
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
              <button type="button" aria-label={`Remove ${l.name}`} onClick={() => onDrop(l)} className="grid size-9 place-items-center rounded-md text-ink-3 transition hover:bg-canvas hover:text-danger">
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
  const card = (p: store.ProductSummary) => <StoreProductCard key={p.id} p={p} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => adder.add({ productId: p.id, name: p.name })} adding={adder.pendingId === p.id} morph={false} />;
  return (
    <>
      <Card className="mx-auto max-w-[640px]">
        <EmptyState
          icon={<ShoppingBag />}
          title="Your cart is empty"
          body={balance !== undefined ? `You have ${fmtNum(balance)} points to spend.` : 'Browse the Reward Store.'}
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
        <section className="mt-10 lg:mt-12">
          <SubHeader title="From your wishlist" />
          <Rail itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]">{fromWishlist.map(card)}</Rail>
        </section>
      )}
      <section className="mt-10 lg:mt-12">
        <SubHeader title="Our picks" />
        <Rail itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]">{popular ? popular.map(card) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}</Rail>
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
