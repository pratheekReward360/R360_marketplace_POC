import { parseAsArrayOf, parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';
import { joinBrands } from '@edge/core';
import type { store } from '@edge/api';
import type { FilterValue, ListQuery } from './filters';

/** How a list address becomes a request. Shared by the page on the server and the list in the browser, so both ask for the same thing. */

export const SORTS = ['popular', 'points_asc', 'points_desc', 'new'] as const;
const COLLECTIONS = ['under-10k', 'new', 'deals'] as const;
export type Collection = (typeof COLLECTIONS)[number];
/** Products per page. */
export const PAGE = 12;

export const parsers = {
  q: parseAsString,
  sub: parseAsString,
  sort: parseAsStringLiteral(SORTS).withDefault('popular'),
  brands: parseAsArrayOf(parseAsString, ',').withDefault([]),
  min: parseAsInteger,
  max: parseAsInteger,
  days: parseAsInteger,
  fits: parseAsBoolean.withDefault(false),
  stock: parseAsBoolean.withDefault(false),
  specs: parseAsArrayOf(parseAsString, '|').withDefault([]),
  collection: parseAsStringLiteral(COLLECTIONS),
  /** keeps the list open on a department, which otherwise opens on its front page */
  all: parseAsInteger,
};

export function toQuery(category: string, sub: string | null, q: string | null, sort: store.ProductSort, f: FilterValue, collection: Collection | null, balance: number | undefined): ListQuery {
  const max = f.fits && balance !== undefined ? Math.min(f.max ?? Infinity, balance) : f.max;
  return {
    category: category === 'all' ? undefined : category,
    sub: sub ?? undefined,
    q: q || undefined,
    sort,
    brands: f.brands.length ? joinBrands(f.brands) : undefined,
    minPoints: f.min ?? undefined,
    maxPoints: max === null || max === Infinity ? undefined : max,
    maxDeliveryDays: f.days ?? undefined,
    inStock: f.inStock ? 'true' : undefined,
    specs: f.specs.length ? f.specs.join('|') : undefined,
    collection: collection ?? undefined,
  };
}

/** Whether an address opens a department's front page: a department with nothing narrowing it. */
export const isFront = (category: string, narrowed: boolean) => !narrowed && category !== 'all';
