'use client';

import { Heart, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { store } from '@edge/api';
import { useApi } from '@/lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Rail } from '@/components/ui';
import { useAddToCart, useWishlist, useLiveWallet } from './hooks';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, SubHeader, useStorePhoneActions } from './ui';

export function WishlistPage() {
  const { data, error, refetch } = useApi(store.getWishlist, undefined, { staleTime: 60_000 });
  const { data: w } = useLiveWallet();
  const wl = useWishlist();
  const cart = useAddToCart();
  const items = data?.items ?? [];
  const phoneActions = useStorePhoneActions({ wishlist: false });

  const moveToCart = async (p: store.ProductSummary) => {
    if (p.requiresChoice) return;
    const ok = await cart.add({ productId: p.id, name: p.name }, { toast: false });
    if (ok) await wl.toggle(p);
  };

  return (
    <>
      <PageHeader
        back={{ href: '/store', label: 'Store' }}
        eyebrow="Reward Store"
        lead="Your "
        accent="wishlist"
        sub={data ? (items.length ? `${items.length} saved product${items.length === 1 ? '' : 's'}. We’ll keep them here until you’re ready.` : 'Tap the heart on any product to save it for later.') : ' '}
        phoneActions={phoneActions}
      />
      <div className="container-edge pb-28 lg:pb-16">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            {Array.from({ length: 4 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <>
            <EmptyState icon={<Heart />} title="Nothing saved yet" body="Save products you love and redeem them when your points add up." action={<Button href="/store">Explore the store</Button>} />
            <Popular balance={w?.points} exclude={[]} title="Popular right now" />
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
            <AnimatePresence initial={false}>
              {items.map((p) => (
                <motion.div key={p.id} layout exit={{ opacity: 0, scale: 0.94 }}>
                  <StoreProductCard
                    p={p}
                    balance={w?.points}
                    saved
                    onToggleSave={() => wl.toggle(p)}
                    footer={
                      <div className="px-3.5 pb-3.5 lg:px-4 lg:pb-4">
                        {p.stock === 'out_of_stock' ? (
                          <Button variant="secondary" size="sm" full disabled>
                            Out of stock
                          </Button>
                        ) : p.requiresChoice ? (
                          <Button variant="soft" size="sm" full href={p.href} transitionTypes={['nav-forward']}>
                            Choose size
                          </Button>
                        ) : (
                          <Button variant="soft" size="sm" full leading={<ShoppingBag className="size-4 max-xs:hidden" />} loading={cart.pendingId === p.id} onClick={() => moveToCart(p)}>
                            Move to cart
                          </Button>
                        )}
                      </div>
                    }
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
        {items.length > 0 && <Popular balance={w?.points} exclude={items.map((p) => p.id)} title="You may also like" className="mt-12 lg:mt-16" />}
      </div>
      <CartFloat />
    </>
  );
}

function Popular({ balance, exclude, title, className }: { balance?: number; exclude: string[]; title: string; className?: string }) {
  const { data } = useApi(store.getHome);
  const wl = useWishlist();
  const cart = useAddToCart();
  const best = data?.collections.find((c) => c.id === 'bestsellers')?.items.filter((p) => !exclude.includes(p.id));
  return (
    <section className={className ?? 'mt-4'}>
      <SubHeader title={title} />
      <Rail itemClassName="basis-[44%] sm:basis-[31%] lg:basis-[calc(25%-15px)]">
        {best ? best.map((p) => <StoreProductCard key={p.id} p={p} balance={balance} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} />) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </Rail>
    </section>
  );
}
