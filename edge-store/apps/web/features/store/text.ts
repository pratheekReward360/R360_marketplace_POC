import { nb } from '@edge/core';

/**
 * Product names never break at a hyphen ("Wi‑Fi", "WH‑CH720N", "noise‑cancelling", "on‑ear"):
 * nb() for units and short words, plus non-breaking hyphens inside every hyphenated word.
 */
export const nbName = (name: string) => nb(name).replace(/(\S)-(?=\S)/g, '$1‑');

/** The brand is printed above the name on a card, so the name need not open with it. */
export function cardName(name: string, brand: string) {
  const rest = name.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? name.slice(brand.length + 1).trim() : '';
  const title = rest.length >= 8 ? (/^[a-z]+[^a-z\s,]/.test(rest) && !/^[a-z]{2,}-[a-z]/.test(rest) ? rest : rest.charAt(0).toUpperCase() + rest.slice(1)) : name;
  // Two lines on a phone: end a long name at a comma rather than in the middle of a word.
  const end = title.length > 56 ? title.lastIndexOf(',', 56) : -1;
  const cut = end > 20 ? title.slice(0, end) : title;
  // Never end inside a bracket: "Watch SE (GPS, 44 mm)" ends before it.
  const open = cut.lastIndexOf('(');
  return nbName(open > 8 && open > cut.lastIndexOf(')') ? cut.slice(0, open).trim() : cut);
}

/** "ord_I8HRJ3" → "#I8HRJ3" (customer-facing order reference, no database prefix). */
export const orderRef = (id: string) => `#${id.replace(/^ord_/i, '').toUpperCase()}`;
