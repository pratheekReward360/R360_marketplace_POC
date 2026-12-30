import { nb } from '@edge/core';

/**
 * Product names never break at a hyphen ("Wi‑Fi", "WH‑CH720N", "noise‑cancelling", "on‑ear"):
 * nb() for units and short words, plus non-breaking hyphens inside every hyphenated word.
 */
export const nbName = (name: string) => nb(name).replace(/(\S)-(?=\S)/g, '$1‑');

/** "ord_I8HRJ3" → "#I8HRJ3" (customer-facing order reference, no database prefix). */
export const orderRef = (id: string) => `#${id.replace(/^ord_/i, '').toUpperCase()}`;
