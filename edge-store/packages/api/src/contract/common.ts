import * as z from 'zod';

/** Shared building blocks for every domain contract. */

export const Id = z.string().min(1);
export const ISODate = z.string().meta({ description: 'Calendar date, YYYY-MM-DD', example: '2026-10-24' });
export const ISODateTime = z.string().meta({ description: 'ISO 8601 date-time with offset', example: '2026-10-07T10:30:00+05:30' });

export const Points = z.number().int().nonnegative().meta({ description: 'EDGE REWARD Points' });
export const Inr = z.number().nonnegative().meta({ description: 'Indian rupees' });

/** A price shown in points, with its rupee value (1 pt = ₹0.20). */
export const Price = z
  .object({
    points: Points,
    inr: Inr.meta({ description: 'Rupee value of the price' }),
  })
  .meta({ id: 'Price' });
export type Price = z.infer<typeof Price>;

export const Image = z
  .object({
    src: z.string().meta({ description: 'Absolute URL or app-relative path' }),
    alt: z.string().default(''),
    /** Product cut-outs sit on a soft field; photos fill the frame. */
    fit: z.enum(['cover', 'contain']).default('cover'),
  })
  .meta({ id: 'Image' });
export type Image = z.infer<typeof Image>;

export const Brand = z
  .object({ id: Id, name: z.string(), logo: z.string().meta({ description: 'Square logo mark URL' }) })
  .meta({ id: 'Brand' });
export type Brand = z.infer<typeof Brand>;

/** Small label on cards. tone: brand (lavender), success (done), warning (expiring), neutral. */
export const Badge = z
  .object({ label: z.string(), tone: z.enum(['brand', 'success', 'warning', 'neutral', 'new']).default('brand') })
  .meta({ id: 'Badge' });
export type Badge = z.infer<typeof Badge>;

/** How the customer pays: points + card. `inr` is charged to `cardId`. */
export const PaySplit = z
  .object({
    points: Points,
    inr: Inr,
    cardId: z.string().optional().meta({ description: 'Required when inr > 0' }),
    emiMonths: z.number().int().optional().meta({ description: 'Convert the card part to EMI (credit cards, ₹5,000 and above): 3, 6, 9 or 12' }),
  })
  .meta({ id: 'PaySplit' });
export type PaySplit = z.infer<typeof PaySplit>;

export const Ok = z.object({ ok: z.literal(true) }).meta({ id: 'Ok' });

export const Cursor = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int(), nextCursor: z.string().nullable() });

/** A link the UI can follow: app route (e.g. "/store/p/123"). */
export const Href = z.string().meta({ description: 'App route, e.g. /store/p/philips-hero' });

/** Status shown as a pill: tone drives colour. */
export const Status = z
  .object({ code: z.string(), label: z.string(), tone: z.enum(['success', 'warning', 'danger', 'neutral', 'brand']) })
  .meta({ id: 'Status' });
export type Status = z.infer<typeof Status>;

export const ErrorBody = z
  .object({ error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }) })
  .meta({ id: 'Error' });
