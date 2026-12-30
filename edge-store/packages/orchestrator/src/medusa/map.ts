import { inrToPoints } from '@edge/core';
import { factLine, keyFacts, lookOf, TAXONOMY, termsOf, type Card, type Full, type Item, type Node } from '@edge/mocks/catalogue';
import * as z from 'zod';
import type { Product, Variant } from './wire';

/** Why a product is not shown. */
export type Skip = 'no_category' | 'no_price' | 'no_photo';
export type Mapped = { item: Item; mixedPrices: boolean } | { skip: Skip };

/** What Medusa has no field for, kept in the product's metadata. Anything missing or malformed is left out. */
const text = z.string().trim().min(1).optional().catch(undefined);
const days = z.coerce.number().int().min(0).max(90).optional().catch(undefined);
const Extra = z.object({
  brand: text,
  warranty: text,
  highlights: z.array(z.string()).catch([]),
  specs: z.record(z.string(), z.coerce.string()).catch({}),
  delivery_days: days,
  return_days: days,
});

const LEAVES = TAXONOMY.all.filter((n) => n.level === 3);
const byName = new Map<string, Node | null>();
// A name two shelves share says nothing about which one is meant.
for (const n of LEAVES) byName.set(n.name.toLowerCase(), byName.has(n.name.toLowerCase()) ? null : n);

/** The shelf a product goes on: the store's sub-category whose id is the Medusa category's handle, else the one with its name. */
function shelfOf(p: Product): Node | undefined {
  const all = p.categories ?? [];
  const byHandle = all.map((c) => TAXONOMY.byId.get(c.handle)).find((n) => n?.level === 3);
  return byHandle ?? all.map((c) => byName.get(c.name.toLowerCase())).find((n) => !!n) ?? undefined;
}

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'option';
const inStock = (v: Variant) => v.manage_inventory === false || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0;
const inr = (v: Variant) => (v.calculated_price?.currency_code?.toLowerCase() === 'inr' ? (v.calculated_price.calculated_amount ?? null) : null);

type Group = Full['variants'][number];
const KINDS: Group['id'][] = ['colour', 'size', 'shade'];
const kindOf = (title: string): Group['id'] => (/colou?r/i.test(title) ? 'colour' : /shade/i.test(title) ? 'shade' : 'size');

/** Medusa's options as the choices on the product page. A single colour is worth showing; any other single value (Medusa's "Default option" among them) is no choice. */
function choices(p: Product): Group[] {
  const free = new Set(KINDS);
  return (p.options ?? []).flatMap((o): Group[] => {
    const values = [...new Set((o.values ?? []).map((v) => v.value))];
    const id = [kindOf(o.title), ...KINDS].find((k) => free.has(k));
    if (!id || (values.length < 2 && !(id === 'colour' && values.length))) return [];
    free.delete(id);
    return [{
      id,
      label: o.title,
      options: values.map((value) => ({
        id: slug(value),
        label: value,
        swatch: null,
        inStock: (p.variants ?? []).some((v) => inStock(v) && v.options?.some((x) => x.option_id === o.id && x.value === value)),
        gallery: null,
      })),
    }];
  });
}

/** A Medusa product as the store's index keeps it. Its handle is its address in the store. */
export function toItem(p: Product, now: number): Mapped {
  const leaf = shelfOf(p);
  if (!leaf) return { skip: 'no_category' };
  const priced = (p.variants ?? []).filter((v) => (inr(v) ?? 0) > 0);
  if (!priced.length) return { skip: 'no_price' };
  const photos = [...new Set([p.thumbnail, ...(p.images ?? []).map((i) => i.url)].filter((u): u is string => !!u))];
  if (!photos.length) return { skip: 'no_photo' };

  const extra = Extra.parse(p.metadata ?? {});
  const brand = extra.brand ?? p.collection?.title ?? 'Unbranded';
  const available = priced.filter(inStock);
  // One price per product is all the store shows: the lowest that can be bought.
  const best = (available.length ? available : priced).reduce((a, b) => (inr(b)! < inr(a)! ? b : a));
  const price = inr(best)!;
  const usual = best.calculated_price!.original_amount ?? price;
  const specs: [string, string][] = Object.entries({ ...(p.material ? { Material: p.material } : {}), ...extra.specs });
  const variants = choices(p);
  const sizes = variants.find((g) => g.id === 'size');
  const look = lookOf(leaf)!;
  const [delivery, returns] = termsOf(leaf);
  const gallery = photos.map((src, i) => ({ src, alt: i ? `${p.title}, view ${i + 1}` : p.title, fit: 'cover' as const }));

  const card: Card = { brand, byline: brand, fact: factLine(look, p.title, specs), name: p.title, image: gallery[0]!, requiresChoice: !!sizes, badge: null };
  const full: Full = {
    type: look.type,
    keyFacts: keyFacts(look, specs, ['Warranty', ...variants.map((g) => g.label)]),
    gallery,
    description: p.description ?? p.subtitle ?? '',
    highlights: extra.highlights,
    specs: [{ label: 'Brand', value: brand }, ...specs.map(([label, value]) => ({ label, value }))],
    variants,
    warranty: extra.warranty ?? null,
    returnDays: extra.return_days ?? returns,
  };
  return {
    mixedPrices: new Set(priced.map(inr)).size > 1,
    item: {
      id: p.handle,
      brand,
      name: p.title,
      leaf: leaf.id,
      points: inrToPoints(price),
      usual: usual > price ? inrToPoints(usual) : null,
      days: extra.delivery_days ?? delivery,
      outOfStock: !available.length,
      age: p.created_at ? Math.max(0, Math.floor((now - Date.parse(p.created_at)) / 86_400_000)) || 0 : 0,
      words: [p.subtitle ?? '', ...extra.highlights].join(' '),
      specs,
      sizes: sizes?.label.toLowerCase().includes('size') ? sizes.options.map((o) => o.label) : [],
      card: JSON.stringify(card),
      full: JSON.stringify(full),
    },
  };
}
