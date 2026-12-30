'use client';

import { Heart, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { store } from '@edge/api';
import { useApi } from '@/lib/api';
import { Button, EmptyState, ErrorState, PageHeader, Rail } from '@/components/ui';
import { useAddToCart, useWishlist } from './hooks';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, SubHeader, useStorePhoneActions } from './ui';

export function WishlistPage() {
  const { data, error, refetch } = useApi(store.getWishlist, undefined, { staleTime: 60_000 });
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
        lead="Your "
        accent="wishlist"
        phoneActions={phoneActions}
      />
      <div className="container-edge pb-28 lg:pb-12">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5 wide:grid-cols-6">
            {Array.from({ length: 4 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <>
            <EmptyState icon={<Heart />} title="Nothing saved yet" body="Save products you love and redeem them when your points add up." action={<Button href="/store">Explore the store</Button>} />
            <Popular exclude={[]} title="Our picks" />
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5 wide:grid-cols-6">
            <AnimatePresence initial={false}>
              {items.map((p) => (
                <motion.div key={p.id} layout exit={{ opacity: 0, scale: 0.94 }}>
                  <StoreProductCard
                    p={p}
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
                          <Button variant="soft" size="sm" full leading={<ShoppingBag className="size-4 max-[379px]:hidden" />} loading={cart.pendingId === p.id} onClick={() => moveToCart(p)}>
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
        {items.length > 0 && <Popular exclude={items.map((p) => p.id)} title="You may also like" className="mt-12 lg:mt-12" />}
      </div>
      <CartFloat />
    </>
  );
}

function Popular({ exclude, title, className }: { exclude: string[]; title: string; className?: string }) {
  const { data } = useApi(store.getHome);
  const wl = useWishlist();
  const cart = useAddToCart();
  const best = data?.collections.find((c) => c.id === 'bestsellers')?.items.filter((p) => !exclude.includes(p.id));
  return (
    <section className={className ?? 'mt-4'}>
      <SubHeader title={title} />
      <Rail itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]">
        {best ? best.map((p) => <StoreProductCard key={p.id} p={p} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} />) : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </Rail>
    </section>
  );
}
