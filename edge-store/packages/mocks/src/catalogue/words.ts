/** Word handling shared by store search (server) and the site-wide search (browser). Holds no product data. */

/** "M&G" and "Fast&Up" are one word to a shopper: "mandg", "fastandup". */
export const joined = (s: string) => [...s.toLowerCase().matchAll(/[a-z0-9]+(?:&[a-z0-9]+)+/g)].map((m) => m[0].replaceAll('&', 'and'));
export const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/[^a-z0-9.₹ ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Edits between two words, a swap of neighbours counting as one. Stops caring above `max`. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]!;
}

/** The nearest known word, or the word itself when it is already known or nothing is close. */
export function correctWord(word: string, vocabulary: Iterable<string>, most = 2, starts = true) {
  if (word.length < 4 || /\d/.test(word)) return word;
  const max = Math.min(most, word.length >= 7 ? 2 : 1);
  let best = word;
  let score = max + 1;
  for (const v of vocabulary) {
    if (starts && v.startsWith(word)) return word;
    if (v.length < 4 || v[0] !== word[0] || Math.abs(v.length - word.length) > max) continue;
    const n = distance(word, v, max);
    // Between two as near, the one that finishes the word: "samsun" is Samsung, not Samson.
    if (n < score || (n === score && n <= max && v.startsWith(word) && !best.startsWith(word))) [best, score] = [v, n];
  }
  return best;
}

/** "under 5,000", "below ₹2000", "10k pts": the most to spend, in points. Rupees when the member says rupees. */
export function budgetOf(q: string): { max: number | null; bare?: boolean; rest: string } {
  const m = q.match(/(under|below|less than|upto|up to|within|max|budget|around)?\s*(₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k|lakh|l)?\b\s*(points?|pts|rupees|rs|inr)?/);
  if (!m || !(m[1] || m[2] || m[5])) return { max: null, rest: q };
  const n = Number(m[3]) * (m[4] === 'k' ? 1_000 : m[4] ? 100_000 : 1);
  const rupees = !!m[2] || (!!m[5] && !/^p/.test(m[5]));
  return { max: rupees ? n * 5 : n, bare: !m[2] && !m[5], rest: q.replace(m[0], ' ') };
}
