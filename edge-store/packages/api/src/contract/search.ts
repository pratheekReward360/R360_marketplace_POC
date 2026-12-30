import * as z from 'zod';
import { endpoint } from '../endpoint';
import { Href, Id, Price } from './common';

// search contract — the shared result shape is defined here so every journey can feed search.
// Each journey's mock registers:  provide('search.<domain>', (q: string) => SearchHit[])

export const SearchHitType = z.enum(['product', 'help', 'page']);

export const SearchHit = z
  .object({
    id: Id,
    type: SearchHitType,
    title: z.string(),
    subtitle: z.string(),
    image: z.string().nullable(),
    href: Href,
    price: Price.nullable(),
  })
  .meta({ id: 'SearchHit' });
export type SearchHit = z.infer<typeof SearchHit>;

const T = 'Search';

export const query = endpoint({
  id: 'search.query',
  method: 'GET',
  path: '/search',
  tag: T,
  summary: 'Search everything: products, pages, help',
  query: z.object({ q: z.string().min(1), type: SearchHitType.optional() }),
  response: z.object({
    q: z.string(),
    corrected: z.string().nullable().meta({ description: 'The words searched, when the spelling was corrected' }),
    incomplete: z.boolean().meta({ description: 'Part of the site did not answer, so some results are missing' }),
    total: z.number().int(),
    groups: z.array(z.object({ type: SearchHitType, label: z.string(), items: z.array(SearchHit) })),
  }),
});

export const suggest = endpoint({
  id: 'search.suggest',
  method: 'GET',
  path: '/search/suggest',
  tag: T,
  summary: 'As-you-type suggestions',
  query: z.object({ q: z.string() }),
  response: z.object({ suggestions: z.array(z.string()), hits: z.array(SearchHit) }),
});

export const trending = endpoint({
  id: 'search.trending',
  method: 'GET',
  path: '/search/trending',
  tag: T,
  summary: 'What EDGE members search for this week (shown before the customer types)',
  response: z.object({
    terms: z.array(z.string()),
    shortcuts: z.array(z.object({ id: Id, title: z.string(), icon: z.string(), href: Href })),
  }),
});
