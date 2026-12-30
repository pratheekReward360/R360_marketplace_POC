import { Compass, Drama, Flower2, Mountain, Sparkles, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { createSerializer, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

export const CATEGORIES = ['tours', 'food', 'adventure', 'wellness', 'shows'] as const;
export type Cat = (typeof CATEGORIES)[number];

export const CAT_ICON: Record<Cat | 'all', LucideIcon> = {
  all: Sparkles,
  tours: Compass,
  food: UtensilsCrossed,
  adventure: Mountain,
  wellness: Flower2,
  shows: Drama,
};

export const listParsers = {
  city: parseAsString,
  cat: parseAsStringLiteral(CATEGORIES),
  max: parseAsInteger,
};

export const pickParsers = {
  date: parseAsString,
  slot: parseAsString,
  /** tickets as "adult.2,child.1" */
  t: parseAsString,
};

export const bookHref = createSerializer(pickParsers);

export function parseTickets(t: string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of (t ?? '').split(',')) {
    const [id, n] = part.split('.');
    if (id && n && Number(n) > 0) out[id] = Math.min(20, Math.floor(Number(n)));
  }
  return out;
}
export const formatTickets = (q: Record<string, number>) =>
  Object.entries(q)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}.${n}`)
    .join(',') || null;

const fullDay = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtLongDay = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return fullDay.format(new Date(y!, m! - 1, d!));
};
