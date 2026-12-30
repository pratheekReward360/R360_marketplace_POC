'use client';

import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { store } from '@edge/api';
import { fmtDayMonth } from '@edge/core';
import { useApi } from '@/lib/api';
import { Button, EmptyState, ErrorState, PageHeader } from '@/components/ui';
import { useAddToCart, useLiveWallet, useWishlist } from './hooks';
import { AffordableShelf } from './sections';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { CartFloat, useStorePhoneActions } from './ui';

export function BuyAgainPage() {
  const { data, error, refetch } = useApi(store.buyAgain);
  const { data: w } = useLiveWallet();
  const wl = useWishlist();
  const cart = useAddToCart();
  const phoneActions = useStorePhoneActions();
  const grid = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5 wide:grid-cols-6';
  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="Buy " accent="again" band phoneActions={phoneActions} />
      <div className="container-edge pb-28 lg:pb-12 lg:pt-7">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : !data ? (
          <div className={grid}>
            {Array.from({ length: 4 }, (_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        ) : data.length === 0 ? (
          <EmptyState icon={<RotateCcw />} title="Nothing to buy again yet" body="What you order from the store shows up here." action={<Button href="/store">Explore the store</Button>} />
        ) : (
          <div className={grid}>
            {data.map(({ product: p, orderedAt, orderHref }) => (
              <StoreProductCard
                key={p.id}
                p={p}
                saved={wl.ids.has(p.id)}
                onToggleSave={() => wl.toggle(p)}
                footer={
                  <div className="px-3.5 pb-3.5 lg:px-4 lg:pb-4">
                    <Link href={orderHref} transitionTypes={['nav-forward']} className="flex min-h-11 items-center t-caption font-semibold text-ink-3 hover:text-burgundy hover:underline">
                      Ordered {fmtDayMonth(orderedAt)}
                    </Link>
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
                }
              />
            ))}
          </div>
        )}
        {data && <AffordableShelf balance={w?.points} exclude={data.map((x) => x.product.id)} className="mt-12 lg:mt-12" />}
      </div>
      <CartFloat />
    </>
  );
}
