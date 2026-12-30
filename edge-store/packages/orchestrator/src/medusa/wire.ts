import * as z from 'zod';

/** The parts of Medusa v2's Store API the store reads. Anything else in an answer is ignored. */

const Page = z.object({ count: z.number(), offset: z.number(), limit: z.number() });

export const Region = z.object({ id: z.string(), currency_code: z.string() });
export const RegionPage = Page.extend({ regions: z.array(Region) });

export const Variant = z.object({
  id: z.string(),
  manage_inventory: z.boolean().nullish(),
  allow_backorder: z.boolean().nullish(),
  inventory_quantity: z.number().nullish(),
  /** Amounts are in rupees, not paise. */
  calculated_price: z.object({ calculated_amount: z.number().nullish(), original_amount: z.number().nullish(), currency_code: z.string().nullish() }).nullish(),
  options: z.array(z.object({ option_id: z.string().nullish(), value: z.string() })).nullish(),
});
export type Variant = z.infer<typeof Variant>;

export const Product = z.object({
  id: z.string(),
  handle: z.string(),
  title: z.string(),
  subtitle: z.string().nullish(),
  description: z.string().nullish(),
  thumbnail: z.string().nullish(),
  material: z.string().nullish(),
  created_at: z.string().nullish(),
  collection: z.object({ title: z.string() }).nullish(),
  categories: z.array(z.object({ name: z.string(), handle: z.string() })).nullish(),
  images: z.array(z.object({ url: z.string() })).nullish(),
  options: z.array(z.object({ id: z.string(), title: z.string(), values: z.array(z.object({ value: z.string() })).nullish() })).nullish(),
  variants: z.array(Variant).nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
});
export type Product = z.infer<typeof Product>;
export const ProductPage = Page.extend({ products: z.array(Product) });

/** Relations and fields that are not in Medusa's answer unless asked for. The price must come first. */
export const PRODUCT_FIELDS = '*variants.calculated_price,+variants.inventory_quantity,*variants.options,*categories,*collection,+metadata';
