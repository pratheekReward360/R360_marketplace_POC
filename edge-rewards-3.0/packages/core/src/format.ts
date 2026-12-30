/** Formatting helpers. Indian grouping everywhere (12,40,000). */

const intIN = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

/** 48250 → "48,250" (Indian grouping) */
export const fmtNum = (n: number) => intIN.format(Math.round(n));

/** 48250 → "48,250 pts" */
export const fmtPts = (n: number, unit = ' pts') => `${fmtNum(n)}${unit}`;

/** 9650 → "₹9,650" ; keeps paise only when present and asked for */
export const fmtINR = (n: number, opts: { paise?: boolean } = {}) =>
  '₹' +
  (opts.paise && n % 1 !== 0
    ? new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
    : intIN.format(Math.round(n)));

/** 120000 → "₹1.2L", 25000000 → "₹2.5Cr", 9650 → "₹9,650" */
export function fmtINRCompact(n: number) {
  if (n >= 1e7) return `₹${trim(n / 1e7)}Cr`;
  if (n >= 1e5) return `₹${trim(n / 1e5)}L`;
  return fmtINR(n);
}
const trim = (x: number) => (Math.round(x * 10) / 10).toString().replace(/\.0$/, '');

/** "36,610 pts + ₹3,138" or "36,610 pts" or "₹3,138" */
export function fmtSplit(points: number, inr: number) {
  if (points > 0 && inr > 0) return `${fmtPts(points)} + ${fmtINR(inr)}`;
  if (inr > 0) return fmtINR(inr);
  return fmtPts(points);
}

const toDate = (d: string | Date) => (typeof d === 'string' ? new Date(d) : d);

/** "Sat, 24 Oct" */
export const fmtDay = (d: string | Date) =>
  toDate(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** "24 Oct 2026" */
export const fmtDate = (d: string | Date) =>
  toDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** "24 Oct" */
export const fmtDayMonth = (d: string | Date) => toDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** "24 Oct", or "7 Oct 2027" when the date is not in the current year. Call only in the browser (reads today). */
export const fmtDayAuto = (d: string | Date) => {
  const x = toDate(d);
  return x.getFullYear() === new Date().getFullYear() ? fmtDayMonth(x) : fmtDate(x);
};

/** "07:05" (24h, like airline schedules) */
export const fmtTime = (d: string | Date) =>
  toDate(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "1h 15m" */
export function fmtDuration(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/** ISO date "2026-10-24" from a Date, in local time */
export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Masks all but the last 4: "XXXX 4521" */
export const maskCard = (last4: string) => `•••• ${last4}`;

/** "Aarav Kapoor" → "AK" */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

/** "Home & Living" → "home-living" */
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const plural = (n: number, one: string, many = `${one}s`) => `${fmtNum(n)} ${n === 1 ? one : many}`;

/** Keeps short hyphenated words and brand names whole on one line: "Wi-Fi" → "Wi‑Fi", "Apple TV+" → "Apple TV+". */
export function nb(text: string) {
  return text
    .replace(/\b([A-Za-z]{1,4})-([A-Za-z]{1,4})\b/g, '$1\u2011$2')
    // a 1–2 letter prefix never splits from its word: e-voucher, e-gift, X-ray
    .replace(/\b([A-Za-z]{1,2})-([A-Za-z]+)\b/g, '$1\u2011$2')
    // model numbers stay whole: WH-1000XM5, SM-S928
    .replace(/\b([A-Z]{1,4})-([A-Z0-9]+)\b/g, '$1\u2011$2')
    // a number keeps its unit: 750 ml, 2 kg, 128 GB, 5000 mAh
    .replace(/(\d)\s(ml|l|g|kg|mm|cm|m|km|GB|TB|mAh|W|min|hrs?)\b/g, '$1\u00a0$2')
    // numbers keep their unit word: 5-star, 2-night, 24-hour
    .replace(/\b(\d+)-([A-Za-z]+)\b/g, '$1\u2011$2')
    // flight and train numbers stay whole: 6E 2131, AI 865
    .replace(/\b([A-Z][A-Z0-9]|\d[A-Z])\s(\d{2,4})\b/g, '$1\u00a0$2')
    // a short last part (≤ 12 chars) travels with its separator: never "… ·" / "4.8★" or "· In store" alone
    .replace(/\s·\s([^·]{1,12})$/, (_, last: string) => '\u00a0·\u00a0' + last.replace(/ /g, '\u00a0'))
    .replace(/\b(TV|Rs|₹|No\.|pts|am|pm)\s/g, (m) => m.replace(/\s$/, '\u00a0'))
    .replace(/\s(TV\+|pts|am|pm|kg|km|min|hrs?)\b/g, '\u00a0$1');
}
