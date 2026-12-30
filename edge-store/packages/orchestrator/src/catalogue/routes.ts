import { store } from '@edge/api';
import { home } from '@edge/mocks/catalogue';
import { route, type Route } from '../gateway';
import type { LiveCatalogue } from './live';

/** Everything the store asks about products. */
export const catalogueRoutes = (c: LiveCatalogue): Route[] => [
  route(store.getHome, async () => home(await c.store())),
  route(store.getMenu, async () => (await c.store()).menu()),
  route(store.getCategory, async ({ params }) => (await c.store()).category(params.id)),
  route(store.getDepartment, async ({ params }) => (await c.store()).department(params.id)),
  route(store.listBrands, async ({ query }) => (await c.store()).brandList(query)),
  route(store.suggest, async ({ query }) => (await c.store()).suggest(query.q)),
  route(store.listProducts, async ({ query }) => (await c.store()).list(query)),
  route(store.getProducts, async ({ query }) => (await c.store()).products(query.ids.split(',').filter(Boolean).slice(0, 50))),
  route(store.similarProducts, async ({ params }) => (await c.store()).similar(params.id)),
  route(store.getProduct, async ({ params }) => (await c.store()).product(params.id)),
];
