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

/** Next Saturday at least `minDays` away — used for "long weekend" trips. */
export function nextSaturday(minDays = 10) {
  const d = daysFromNow(minDays);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  return d;
}

/** Unsplash photo, self-hosted in apps/web/public/assets/photos so it loads on any network.
 *  The web app resizes it per screen (next/image). `w` is kept for call-site compatibility. */
export const unsplash = (id: string, _w = 1200) => `/EdgeRewards3.0/assets/photos/${id}.jpg`;

/** Offset cursor pagination over an array. */
export function paginate<T>(items: T[], cursor: string | undefined, limit: number) {
  const start = cursor ? Number(cursor) || 0 : 0;
  const slice = items.slice(start, start + limit);
  const next = start + limit < items.length ? String(start + limit) : null;
  return { items: slice, total: items.length, nextCursor: next };
}

export const A = (p: string) => `/EdgeRewards3.0/assets/${p}`;
export const logo = (name: string) => `/EdgeRewards3.0/assets/logos/${name}.svg`;
