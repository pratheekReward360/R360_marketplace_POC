import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Href, Id, ISODate, Price } from './common';

/**
 * Home is a curated feed (typically CMS-driven), so the home page needs one request.
 * Live numbers (points, expiring, milestone) come from `wallet.get`.
 */

const Promo = z.object({
  id: Id,
  eyebrow: z.string(),
  title: z.string(),
  body: z.string(),
  image: z.string(),
  href: Href,
  cta: z.string(),
  terms: z.boolean().default(true),
});

const Tile = z.object({ id: Id, title: z.string(), image: z.string(), href: Href });

export const HomeFeed = z
  .object({
    hero: z.object({ chips: z.array(z.string()).meta({ description: 'Suggested AHA! prompts' }) }),
    worlds: z.array(z.object({ id: Id, title: z.string(), sub: z.string(), icon: z.string(), href: Href, badge: Badge.nullable() })),
    travelPromos: z.array(Promo),
    trending: z.array(z.object({ id: Id, city: z.string(), sub: z.string(), tag: z.string(), image: z.string(), from: Price, href: Href })),
    products: z.array(z.object({ id: Id, brand: z.string(), name: z.string(), image: z.string(), imageFit: z.enum(['cover', 'contain']).default('contain'), price: Price, href: Href, badge: Badge.nullable() })),
    vouchers: z.array(z.object({ id: Id, brand: z.string(), logo: z.string(), from: Price, mode: z.enum(['online', 'instore', 'both']), href: Href })),
    partners: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), href: Href, category: z.string().meta({ description: 'What the partner sells, e.g. "Electronics"' }) })),
    transferPartners: z.array(z.object({ id: Id, name: z.string(), kind: z.enum(['airline', 'hotel']), logo: z.string(), ratio: z.string(), href: Href })),
    dealPromos: z.array(Promo),
    dealBrands: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), offer: z.string(), href: Href })),
    dealCategories: z.array(Tile),
    bills: z.object({
      dueTotalInr: z.number(),
      items: z.array(z.object({ id: Id, name: z.string(), sub: z.string(), icon: z.string(), amountInr: z.number(), dueOn: ISODate, state: z.enum(['due', 'autopay', 'low']), href: Href })),
    }),
    subscriptions: z.object({
      monthlyInr: z.number(),
      items: z.array(z.object({ id: Id, name: z.string(), logo: z.string(), amountInr: z.number(), renewsOn: ISODate, href: Href })),
      insight: z.object({ text: z.string(), href: Href }).nullable(),
    }),
    morePromos: z.array(Promo),
  })
  .meta({ id: 'HomeFeed' });
export type HomeFeed = z.infer<typeof HomeFeed>;

export const homeFeed = endpoint({ id: 'home.feed', method: 'GET', path: '/home', tag: 'Home', summary: 'Curated home feed', response: HomeFeed });
