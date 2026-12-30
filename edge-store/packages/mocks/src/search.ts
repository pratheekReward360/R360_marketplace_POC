import { search, type SearchHit, type store } from '@edge/api';
import './domains/help';
import './domains/search';
import { provide } from './providers';
import { internal } from './runtime';

/**
 * Global search on the server, for the first HTML of a search page. Products come from the
 * orchestrator, which hands its own search in.
 * The browser asks again for the member's own answer.
 */

type FindProducts = (q: string) => Promise<store.ProductSummary[]>;
let find: FindProducts = async () => [];

provide('search.store', async (q: string): Promise<SearchHit[]> => {
  if (!q.trim()) return [];
  return (await find(q)).map((d) => ({ id: d.id, type: 'product', title: d.name, subtitle: d.brand, image: d.image.src, href: d.href, price: d.price }));
});

/** The same answer for everybody. */
export async function sharedSearch(q: string, products: FindProducts) {
  find = products;
  return search.query.response.parse(await internal(search.query, { query: { q } }));
}
