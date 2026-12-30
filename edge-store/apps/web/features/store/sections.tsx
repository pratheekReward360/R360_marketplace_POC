'use client';

import { store } from '@edge/api';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { ArrowLink, Rail } from '@/components/ui';
import { useAddToCart, useWishlist } from './hooks';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { useRecent } from './recent';
import { SubHeader } from './ui';

/** What the balance covers in full: opens the store, and ends every search, so there is always something to take home. */
export function AffordableShelf({ balance, exclude = [], title = 'Fits your balance', category, narrow, className }: { /** beside a side column on web: four cards, not five */ narrow?: boolean; balance?: number; exclude?: string[]; title?: string; /** only from this department */ category?: string; className?: string }) {
  const { data } = useApi(store.listProducts, { query: { category, maxPoints: balance ?? 0, sort: 'popular', limit: 24 } }, { enabled: !!balance });
  const wl = useWishlist();
  const cart = useAddToCart();
  const items = data?.items.filter((p) => p.stock !== 'out_of_stock' && !exclude.includes(p.id)).slice(0, 10);
  if (balance !== undefined && (!balance || (items && items.length < (category ? 5 : 1)))) return null;
  return (
    <section className={className}>
      <SubHeader title={title} action={<ArrowLink href={`/store/c/${category ?? 'all'}?fits=true`}>See all</ArrowLink>} />
      <Rail tight={narrow} itemClassName={cn('basis-[47%] sm:basis-[31%]', narrow ? 'lg:basis-[calc(25%-15px)] wide:basis-[calc(20%-16px)]' : 'lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]')}>
        {items
          ? items.map((p) => <StoreProductCard key={p.id} p={p} morph={false} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} />)
          : Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
      </Rail>
    </section>
  );
}

/** What this member looked at last, newest first. Hidden until there are two. */
export function RecentlyViewed({ exclude, className }: { exclude?: string; className?: string }) {
  const ids = useRecent().filter((x) => x !== exclude);
  const { data } = useApi(store.listProducts, { query: { ids: ids.join(','), limit: 10 } }, { enabled: ids.length > 1 });
  const wl = useWishlist();
  const cart = useAddToCart();
  if (ids.length < 2 || !data?.items.length) return null;
  return (
    <section className={className}>
      <SubHeader title="Recently viewed" />
      <Rail itemClassName="basis-[47%] sm:basis-[31%] lg:basis-[calc(20%-16px)] wide:basis-[calc(16.666%-17px)]">
        {data.items.map((p) => (
          <StoreProductCard key={p.id} p={p} morph={false} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} />
        ))}
      </Rail>
    </section>
  );
}
