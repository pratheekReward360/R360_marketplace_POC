import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProductPage, ProductRouteSkeleton } from '@/features/store/product-page';
import { ServerAnswers } from '@/lib/server-answers';
import { productAnswers, productName } from '@/lib/store-server';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await productName((await params).id)) ?? 'Product' };
}

/**
 * Pre-render the first hundred product pages, so a tap on a card renders the page (and its shared-element morph)
 * in the same commit. Every other product renders on demand.
 */
export async function generateStaticParams() {
  const { catalogue } = await import('@edge/mocks/catalogue');
  const s = catalogue();
  return s.cards(s.best(null, 100)).map((p) => ({ id: p.id }));
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<ProductRouteSkeleton />}>
      <Product params={params} />
    </Suspense>
  );
}

async function Product({ params }: Props) {
  const { id } = await params;
  return (
    <ServerAnswers answers={await productAnswers(id)}>
      <ProductPage params={params} />
    </ServerAnswers>
  );
}
