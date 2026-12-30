import { isoDay } from '@edge/core';

/** Dates relative to "now", so the demo always looks current. */
export const daysFromNow = (days: number, hour = 10, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d;
};
export const isoIn = (days: number, hour = 10, minute = 0) => daysFromNow(days, hour, minute).toISOString();
export const dayIn = (days: number) => isoDay(daysFromNow(days));


/** A photo in apps/web/public/assets/photos. The web app resizes it per screen (next/image). */
export const photo = (id: string) => `/EdgeStore/assets/photos/${id}.jpg`;

/** Offset cursor pagination over an array. */
export function paginate<T>(items: T[], cursor: string | undefined, limit: number) {
  const start = cursor ? Number(cursor) || 0 : 0;
  const slice = items.slice(start, start + limit);
  const next = start + limit < items.length ? String(start + limit) : null;
  return { items: slice, total: items.length, nextCursor: next };
}

export const logo = (name: string) => `/EdgeStore/assets/logos/${name}.svg`;
