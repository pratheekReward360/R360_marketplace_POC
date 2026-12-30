'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { use } from 'react';
import { store } from '@edge/api';
import { fmtNum, inTitle, placeLead } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { useAddToCart, useLiveWallet, useWishlist } from './hooks';
import { isFront } from './list-query';
import { StoreListing } from './listing';
import { StoreImage, Thumb } from './media';
import { ProductCardSkeleton, StoreProductCard } from './product-card';
import { StoreSearchBox } from './search-box';
import { AffordableShelf, RecentlyViewed } from './sections';
import { Aisle, PointsTile, type Tone } from './showcase';
import { StoreBanners } from './storefront';
import { nbName } from './text';
import { CartFloat, SubHeader, useStorePhoneActions } from './ui';

type Page = store.DepartmentPage;
/** One gap between sections, 32px on phone and 48px on web. */
const GAP = 'container-edge pt-8 lg:pt-12';

/** An address in the store: a department opens on its front page, anything narrower opens the list. */
export function StorePlace({ params, listed }: { params: Promise<{ category: string }>; /** the server found no front page here */ listed?: boolean }) {
  const { category } = use(params);
  const plain = isFront(category, useSearchParams().size > 0) && !listed;
  const { data, error, isPending } = useApi(store.getDepartment, { params: { id: category } }, { enabled: plain });
  // An old address of a category, or a department still too small for a front, opens as a list.
  if (!plain || data?.front === false || error?.status === 404) return <StoreListing params={params} />;
  if (error) return <ErrorState error={error} />;
  return <Front page={isPending ? undefined : data} />;
}

function Front({ page: d }: { page?: Page }) {
  const { data: w } = useLiveWallet();
  const wl = useWishlist();
  const cart = useAddToCart();
  const phoneActions = useStorePhoneActions();
  const card = (p: store.ProductSummary) => <StoreProductCard key={p.id} p={p} saved={wl.ids.has(p.id)} onToggleSave={() => wl.toggle(p)} onAdd={() => cart.add({ productId: p.id, name: p.name })} adding={cart.pendingId === p.id} />;
  const all = d && `${d.href}?all=1`;
  const onPage = d ? [...d.banners.map((b) => b.product), ...d.aisles.flatMap((a) => a.items), ...d.items].map((p) => p.id) : [];
  const aisle = (i: number) => {
    const a = d?.aisles[i];
    return a && <Aisle key={a.id} lead={placeLead(a.id)} accent={nbName(inTitle(a.name))} image={a.image} href={a.href} cta="Shop now" links={a.children} items={a.items} index={i} tone={i + 1} card={card} className="!pb-0 !pt-8 lg:!pt-12" />;
  };
  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead={d ? placeLead(d.id) : 'Shop '} accent={d && nbName(inTitle(d.name))} sub={d ? `${fmtNum(d.count)} products` : '\u00a0'} phoneTitle={d?.name ?? 'Reward Store'} band phoneActions={phoneActions}>
        <StoreSearchBox size="md" className="mt-4 lg:hidden" />
      </PageHeader>
      <div className="pb-28 lg:pb-12">
        <Categories list={d?.categories} />

        <div className={cn(GAP, 'grid gap-3 !pt-5 lg:gap-5 lg:!pt-7', (!d || d.points.length > 0) && 'lg:grid-cols-[minmax(0,1fr)_392px]')}>
          <div className="min-w-0">
            <StoreBanners banners={d?.banners} compact />
          </div>
          {d?.points.length !== 0 && (
            <div className="grid auto-cols-fr grid-flow-col gap-3 lg:h-[340px] lg:auto-rows-fr lg:grid-flow-row lg:gap-5">
              {d
                ? d.points.map((x, i) => <PointsTile key={x.href} word={x.from ? 'From' : 'Under'} big={fmtNum(x.points)} small={`${fmtNum(x.count)} products`} href={x.href} tone={(['blush', 'pink'] as Tone[])[i]!} className="lg:!h-full" />)
                : [0, 1].map((i) => <Skeleton key={i} className="h-[148px] w-full rounded-xl lg:h-full" />)}
            </div>
          )}
        </div>

        {d && <AffordableShelf balance={w?.points} category={d.id} exclude={onPage} className={GAP} />}

        {d?.shopBy && (
          <section className={GAP}>
            <SubHeader title={d.shopBy.lead + d.shopBy.accent} />
            <LinkChips items={d.shopBy.values.map((v) => ({ name: v.value, count: v.count, href: v.href }))} />
          </section>
        )}

        {aisle(0)}
        {aisle(1)}

        {!!d?.brands.length && (
          <section className={GAP}>
            <SubHeader title={d.id === 'books' ? 'Publishers' : 'Brands'} />
            <LinkChips items={d.brands} />
          </section>
        )}

        {aisle(2)}
        {aisle(3)}

        <section className={GAP}>
          <SubHeader title={d ? (placeLead(d.id) === 'For ' ? `Everything for ${inTitle(d.name)}` : `All ${inTitle(d.name)}`) : 'All products'} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5 wide:grid-cols-6">
            {d ? d.items.map((p, i) => <div key={p.id} className={cn(i >= 8 && 'max-lg:hidden')}>{card(p)}</div>) : Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
          {d && (
            <div className="flex justify-center pt-6 lg:pt-8">
              <Button href={all} size="lg" variant="secondary">
                See all {fmtNum(d.count)} products
              </Button>
            </div>
          )}
        </section>

        <RecentlyViewed className={GAP} />
      </div>
      <CartFloat />
    </>
  );
}

/** What is in the department. Many: photo above name. Two to four: wide tiles with the photo beside the name. */
function Categories({ list }: { list?: Page['categories'] }) {
  const few = !!list && list.length < 5;
  // Five to nine sit on one row; more than that wrap in sixes.
  const columns = !list || list.length > 9 ? 6 : list.length;
  return (
    <section aria-label="Categories" className="container-edge pt-5 lg:pt-7">
      <ul className={cn('no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:gap-5 lg:overflow-visible lg:px-0')} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {list
          ? list.map((c) => (
              <li key={c.id} className="w-[108px] shrink-0 lg:w-auto">
                <Link href={c.href} transitionTypes={['nav-forward']} className={cn('group block text-center', few && 'lg:flex lg:h-[132px] lg:items-center lg:gap-5 lg:rounded-lg lg:border lg:border-line lg:bg-white lg:px-5 lg:text-left lg:shadow-card lg:transition lg:hover:-translate-y-0.5 lg:hover:shadow-raised')}>
                  <span className={cn('block overflow-hidden rounded-lg border border-line shadow-card transition duration-200', few ? 'lg:hidden' : 'group-hover:-translate-y-0.5 group-hover:shadow-raised')}>
                    <StoreImage src={c.image.src} alt="" fit={c.image.fit} inset="sm" sizes="(min-width:1024px) 190px, 108px" />
                  </span>
                  {few && <Thumb src={c.image.src} alt="" fit={c.image.fit} size={92} className="max-lg:hidden" />}
                  <span className={cn('mt-2.5 block min-w-0', few && 'lg:mt-0')}>
                    <span className="block text-[13px] font-bold leading-4 text-ink group-hover:text-burgundy lg:text-[15px] lg:leading-5">{c.name}</span>
                    <span className={cn('mt-0.5 hidden t-caption text-ink-3', few && 'lg:block')}>{fmtNum(c.count)} products</span>
                  </span>
                </Link>
              </li>
            ))
          : Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="w-[108px] shrink-0 lg:w-auto">
                <Skeleton className="aspect-square w-full rounded-lg" />
                <Skeleton className="mx-auto mt-3 h-3.5 w-2/3" />
              </li>
            ))}
      </ul>
    </section>
  );
}

function LinkChips({ items }: { items: { name: string; count: number; href: string }[] }) {
  return (
    <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:gap-2.5 lg:px-0">
      {items.map((x) => (
        <li key={x.name} className="shrink-0">
          <QuietLink href={x.href} transitionTypes={['nav-forward']} className="flex h-11 items-center gap-2 rounded-full bg-white px-4 lg:h-9 text-[14px] font-semibold text-ink-2 ring-1 ring-inset ring-line-strong transition hover:text-burgundy hover:ring-burgundy">
            {x.name} <span className="t-caption font-normal text-ink-3">{fmtNum(x.count)}</span>
          </QuietLink>
        </li>
      ))}
    </ul>
  );
}
