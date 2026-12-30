import { search, store, type EndpointOutput, type SearchHit } from '@edge/api';
import { answer } from './catalogue';
import './domains/help';
import './domains/search';
import { provide } from './providers';
import { internal } from './runtime';

/**
 * Global search on the server, for the first HTML of a search page. Products come straight from the catalogue.
 * The browser asks again for the member's own answer.
 */

provide('search.store', (q: string): SearchHit[] => {
  if (!q.trim()) return [];
  const { status, body } = answer('/store/products', new URLSearchParams({ q, limit: '8' }));
  if (status !== 200) return [];
  return (body as EndpointOutput<typeof store.listProducts>).items.map((d) => ({ id: d.id, type: 'product', title: d.name, subtitle: d.brand, image: d.image.src, href: d.href, price: d.price }));
});

/** The same answer for everybody. */
export async function sharedSearch(q: string) {
  return search.query.response.parse(await internal(search.query, { query: { q } }));
}
