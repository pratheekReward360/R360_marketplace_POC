import { TAXONOMY, type Node } from './taxonomy';
import type { Item } from './db';
import { placeOf } from './merge';
import { factLine, keyFacts, lookOf } from './presentation';
import type { Card, Full } from './query';
import { RANGE_FILES } from './range';

/**
 * Products stocked from the brands' own shops (docs/STOCKING.md). One file per category in range/, best first.
 * `source` is the page the facts and price came from; `price` says how sure the price is.
 */
export interface Stocked {
  id: string;
  leaf: string;
  brand: string;
  name: string;
  inr: number;
  price: 'brand' | 'seller' | 'sample';
  source: string;
  photos: string[];
  description: string;
  highlights: string[];
  specs: string[][];
  sizes: string[];
}

/** Days to deliver and to return, by category, else by department. Demo store policy. */
const TERMS: Record<string, [days: number, returnDays: number]> = {
  mobile: [2, 7], electronics: [2, 7], fashion: [3, 10], footwear: [3, 10], 'travel-gear': [3, 10], 'large-appliances': [5, 7], appliances: [3, 7],
  'living-furniture': [6, 7], 'bedroom-furniture': [6, 7], 'dining-furniture': [6, 7], 'office-furniture': [6, 7], 'outdoor-furniture': [6, 7],
  writing: [2, 7], paper: [2, 7], desk: [2, 7], 'art-supplies': [2, 7], 'oral-care': [2, 0], 'personal-care': [2, 7], 'fitness-sports-nutrition': [2, 0],
};

/** The policy for a sub-category. */
export const termsOf = (leaf: Node) => TERMS[leaf.id] ?? TERMS[leaf.parent!.id] ?? TERMS[leaf.parent!.parent!.id] ?? ([3, 7] as const);

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Each with its place in the featured order: the first of every sub-category, then the second of each, and so on. */
export function stockedItems(): { item: Item; pop: number }[] {
  return RANGE_FILES.flatMap((file) => {
    const seen = new Map<string, number>();
    return file.flatMap((p) => {
      const leaf = placeOf(p.id, p.leaf);
      if (!leaf) return [];
      const place = seen.get(leaf) ?? 0;
      seen.set(leaf, place + 1);
      const node = TAXONOMY.byId.get(leaf)!;
      const [days, returnDays] = termsOf(node);
      const look = lookOf(node)!;
      // A book cover fills its picture from top to bottom, so it is set in from the frame.
      const read = look.type === 'read';
      const gallery = p.photos.map((_, i) => ({ src: `/EdgeStore/assets/products/range/${p.id}${i ? `-${i + 1}` : ''}.webp`, alt: i ? `${p.name}, view ${i + 1}` : p.name, fit: read ? ('contain' as const) : ('cover' as const) }));
      const specs = (p.specs as [string, string][]).map(([l, v]): [string, string] => [l, v === 'All' && l === 'Life stage' ? 'All ages' : v === 'All' && l === 'Breed size' ? 'All breeds' : v]);
      const author = read ? specs.find(([l]) => l === 'Author')?.[1] : undefined;
      const card: Card = { brand: p.brand, byline: author ?? p.brand, fact: factLine(look, p.name, specs), name: p.name, image: gallery[0]!, requiresChoice: p.sizes.length > 0, badge: null };
      const full: Full = {
        type: look.type,
        keyFacts: keyFacts(look, specs, ['Warranty', ...(author ? ['Author'] : []), ...(p.sizes.length ? ['Size'] : [])]),
        gallery,
        description: p.description,
        highlights: p.highlights,
        specs: [{ label: look.type === 'read' ? 'Publisher' : 'Brand', value: p.brand }, ...specs.filter(([label]) => label !== 'Publisher').map(([label, value]) => ({ label, value }))],
        variants: p.sizes.length ? [{ id: 'size', label: 'Size', options: p.sizes.map((s) => ({ id: s.toLowerCase().replace(/[^a-z0-9]+/g, '-'), label: s, swatch: null, inStock: true, gallery: null })) }] : [],
        warranty: specs.find(([l]) => l === 'Warranty')?.[1] ?? null,
        returnDays,
      };
      const h = hash(p.id);
      const item: Item = {
        id: p.id, brand: p.brand, name: p.name, leaf, points: p.inr * 5, usual: null, days, outOfStock: false, age: 5 + ((h >>> 6) % 170), words: [...p.highlights, author ?? ''].join(' '), specs, sizes: p.sizes,
        card: JSON.stringify(card), full: JSON.stringify(full),
      };
      // What came from another department follows what the shelf is known for.
      return [{ item, pop: 84 - place * 3 - (h % 5) - (leaf === p.leaf ? 0 : 12) }];
    });
  });
}
