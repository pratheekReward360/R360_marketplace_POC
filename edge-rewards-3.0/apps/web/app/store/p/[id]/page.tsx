import { Suspense } from 'react';
import { ProductPage, ProductRouteSkeleton } from '@/features/store/product-page';

export const metadata = { title: 'Product' };

/**
 * Pre-render the catalogue's product pages, so a tap on a card renders the page (and its shared-element morph)
 * in the same commit. Ids come from the store's product list; unknown ids still render on demand.
 */
export async function generateStaticParams() {
  const [{ internal }, { store }] = await Promise.all([import('@edge/mocks'), import('@edge/api')]);
  const list = await internal(store.listProducts, { query: { limit: 100 } });
  return list.items.map((p) => ({ id: p.id }));
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ProductRouteSkeleton />}>
      <ProductPage params={params} />
    </Suspense>
  );
}
