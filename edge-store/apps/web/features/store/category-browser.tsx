'use client';

import Link from 'next/link';
import { ArrowRight, RotateCcw, SearchX, Store, Tag } from 'lucide-react';
import { use, type ReactNode } from 'react';
import { store } from '@edge/api';
import { fmtNum, inTitle, placeLead } from '@edge/core';
import { useApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Button, Card, EmptyState, ErrorState, ListRow, PageHeader, Skeleton } from '@/components/ui';
import { QuietLink } from '@/components/ui/quiet-link';
import { CategoryIcon } from './category-icon';
import { Thumb } from './media';
import { nbName } from './text';
import { StoreSearchBox } from './search-box';
import { CartFloat, SubHeader, useStorePhoneActions } from './ui';

const browse = (id: string) => `/store/categories/${id}`;
const products = (n: number) => `${fmtNum(n)} product${n === 1 ? '' : 's'}`;

/** Closes the last row of three, however many departments there are. */
function MoreWays({ n }: { n: number }) {
  const three = ['lg:col-span-3', 'lg:col-span-2', 'lg:col-span-1'][n % 3];
  return (
    <div className={cn('flex flex-col justify-center rounded-lg bg-blush p-5 ring-1 ring-inset ring-blush-strong', three)}>
      <p className="t-h4 text-ink">More ways to shop</p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        {[
          ['/store/c/all?collection=deals', 'Offers', Tag] as const,
          ['/store/brands', 'Brands', Store] as const,
          ['/store/buy-again', 'Buy again', RotateCcw] as const,
        ].map(([href, label, Icon]) => (
          <Link key={href} href={href} transitionTypes={['nav-forward']} className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-bold text-burgundy ring-1 ring-inset ring-blush-strong transition hover:ring-burgundy">
            <Icon className="size-4" aria-hidden /> {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** The whole store by department. Phone: a list that opens level by level. Web: every department with its categories. */
export function AllCategories() {
  const { data: menu, error, refetch } = useApi(store.getMenu);
  const phoneActions = useStorePhoneActions({ browse: false });
  const departments = menu?.departments;
  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="All " accent="categories" band phoneActions={phoneActions}>
        <StoreSearchBox size="md" className="mt-4 lg:hidden" />
      </PageHeader>
      <div className="container-edge pb-28 lg:pb-12 lg:pt-7">
        {error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : (
          <>
            <ul className="mb-5 grid grid-cols-3 gap-3 lg:hidden">
              <Quick href="/store/c/all?collection=deals" icon={<Tag />} label="Offers" />
              <Quick href="/store/brands" icon={<Store />} label="Brands" />
              <Quick href="/store/buy-again" icon={<RotateCcw />} label="Buy again" />
            </ul>

            <Card className="divide-y divide-line overflow-hidden lg:hidden">
              {departments ? departments.map((d) => <ListRow key={d.id} href={browse(d.id)} chevron leading={d.image ? <Thumb src={d.image.src} alt="" fit={d.image.fit} size={52} /> : <Glyph icon={d.icon} />} title={d.name} sub={products(d.count)} />) : <Rows n={8} />}
            </Card>

            <div className="hidden gap-5 lg:grid lg:grid-cols-3">
              {departments
                ? departments.map((d) => (
                    <Card key={d.id} className="p-5">
                      <Link href={d.href} transitionTypes={['nav-forward']} className="group flex items-center gap-4">
                        {d.image ? <Thumb src={d.image.src} alt="" fit={d.image.fit} size={64} /> : <Glyph icon={d.icon} />}
                        <span className="min-w-0">
                          <span className="block t-h4 text-ink group-hover:text-burgundy">{d.name}</span>
                          <span className="block t-caption text-ink-3">{products(d.count)}</span>
                        </span>
                      </Link>
                      <ul className="mt-4 columns-2 gap-x-5">
                        {d.categories.map((c) => (
                            <li key={c.id} className="break-inside-avoid">
                              <QuietLink href={c.href} transitionTypes={['nav-forward']} className="block py-1.5 text-[14px] leading-5 text-ink-2 hover:text-burgundy hover:underline">
                                {c.name}
                              </QuietLink>
                            </li>
                          ))}
                      </ul>
                    </Card>
                  )).concat(<MoreWays key="more" n={departments.length} />)
                : Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-[220px] w-full rounded-lg" />)}
            </div>
          </>
        )}
      </div>
      <CartFloat />
    </>
  );
}

/** One level of the browser. A category opens the next level; a sub-category opens its products. */
export function CategoryLevel({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: c, error, refetch } = useApi(store.getCategory, { params: { id } });
  const phoneActions = useStorePhoneActions({ browse: false });
  const parent = c?.path.at(-2);
  const back = parent ? { href: browse(parent.id), label: parent.name } : { href: '/store/categories', label: 'All categories' };

  if (error)
    return error.status === 404 ? (
      <CategoryMissing />
    ) : (
      <>
        <PageHeader back={back} lead="Categories" />
        <ErrorState error={error} onRetry={refetch} />
      </>
    );
  // Only a category with something under it opens another level.
  const next = (x: store.CategoryPage['children'][number]) => (x.children.length ? browse(x.id) : x.href);
  return (
    <>
      <PageHeader back={back} lead={c ? placeLead(c.id) : <Skeleton className="h-9 w-48" />} accent={c && nbName(inTitle(c.name))} phoneTitle={c?.name ?? ''} band phoneActions={phoneActions} />
      <div className="container-edge pb-28 lg:pb-12 lg:pt-7">
        <Card className="overflow-hidden max-lg:divide-y max-lg:divide-line lg:grid lg:grid-cols-3 lg:[&>*]:border-b lg:[&>*]:border-r lg:[&>*]:border-line">
          {!c ? (
            <Rows n={6} />
          ) : (
            <>
              <ListRow
                  href={c.href}
                  leading={c.image ? <Thumb src={c.image.src} alt="" fit={c.image.fit} size={52} /> : <Glyph icon={c.icon} />}
                  title={<span className="text-burgundy">Shop all {fmtNum(c.count)}</span>}
                  trailing={<ArrowRight className="size-5 text-burgundy" />}
                />
              {c.children.map((x) => (
                <ListRow key={x.id} href={next(x)} chevron leading={x.image ? <Thumb src={x.image.src} alt="" fit={x.image.fit} size={52} /> : undefined} title={x.name} sub={products(x.count)} />
              ))}
            </>
          )}
        </Card>
        {!!c?.brands.length && (
          <section className="mt-8">
            <SubHeader title="Brands" />
            <ul className="flex flex-wrap gap-2">
              {c.brands.map((b) => (
                <li key={b.name}>
                  <Link href={b.href} transitionTypes={['nav-forward']} className="flex h-11 items-center rounded-full bg-white px-4 lg:h-9 text-[14px] font-semibold text-ink-2 ring-1 ring-inset ring-line-strong transition hover:text-burgundy hover:ring-burgundy">
                    {b.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <CartFloat />
    </>
  );
}

export function CategoryMissing() {
  return (
    <>
      <PageHeader back={{ href: '/store', label: 'Store' }} lead="Category " accent="not found" />
      <EmptyState icon={<SearchX />} title="We couldn’t find that category" action={<Button href="/store/categories">See all categories</Button>} />
    </>
  );
}

function Quick({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <li>
      <Link href={href} transitionTypes={['nav-forward']} className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-lg bg-white text-[13px] font-bold text-ink shadow-card ring-1 ring-inset ring-line active:scale-[.98] [&_svg]:size-[22px] [&_svg]:text-burgundy">
        {icon}
        {label}
      </Link>
    </li>
  );
}

function Glyph({ icon }: { icon: string }) {
  return (
    <span className="grid size-[52px] shrink-0 place-items-center rounded-md bg-blush text-burgundy">
      <CategoryIcon name={icon} className="size-6" />
    </span>
  );
}

function Rows({ n }: { n: number }) {
  return Array.from({ length: n }, (_, i) => (
    <div key={i} className="flex min-h-16 items-center gap-3.5 px-4 py-3">
      <Skeleton className="size-[52px] shrink-0" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-3 w-1/4" />
      </div>
    </div>
  ));
}
