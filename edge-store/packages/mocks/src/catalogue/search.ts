import type { Row } from './db';
import type { Store } from './query';
import { TAXONOMY } from './taxonomy';
import { budgetOf, correctWord, joined, norm } from './words';

/** Words that say nothing about the product. */
const NOISE = new Set('a an the for of to with in on and or my me i want need some something good best nice buy get show find please idea ideas new under below less than upto up within budget around cheap'.split(' '));
/** What people call it → what the catalogue calls it. More than one word: any of them will do. */
const SAME: Record<string, string> = {
  headphone: 'headphones', mobile: 'phone', mobiles: 'phone', smartphone: 'phone', cellphone: 'phone', earphones: 'audio', earphone: 'audio', earbuds: 'audio', earpods: 'airpods', speaker: 'speakers', speakers: 'audio',
  fridge: 'refrigerators', shoes: 'footwear', shoe: 'footwear', sneaker: 'footwear', sneakers: 'footwear', perfume: 'fragrance', perfumes: 'fragrance', scent: 'fragrance', deo: 'deodorants',
  suitcase: 'suitcases', trolley: 'suitcases', luggage: 'suitcases', handbag: 'handbags', purse: 'bags', bag: 'bags', toy: 'toys', earring: 'earrings', jewelry: 'jewellery', necklace: 'necklaces', cycle: 'bicycles bikes', cycles: 'bicycles bikes', bicycle: 'bicycles bikes', bike: 'bikes bicycles', kettle: 'kettles', tshirt: 'shirt', tshirts: 'shirt', ring: 'rings', bat: 'bats', gym: 'fitness', lamp: 'lighting', television: 'tv', couch: 'sofas',
};
/** Everyday phrases → the store's words for them. */
const PHRASES: [RegExp, string][] = [
  [/\bface ?wash(es)?\b/g, 'cleansers'],
  [/\b(wireless|bluetooth|tws) (earbuds?|earphones?)\b/g, 'earbuds'],
  [/\b(wireless|bluetooth|portable) speakers?\b/g, 'speaker'],
  [/\b(trolley|travel) bags?\b/g, 'suitcase'],
  [/\bps ?5\b/g, 'playstation 5'],
  [/\bbed sheets?\b/g, 'bedsheet'],
  [/\bbp (machine|monitor)s?\b/g, 'blood pressure monitor'],
  [/\bweighing machines?\b/g, 'weighing scale'],
  [/\bt shirts?\b/g, 'tshirt'],
  [/\b(baby|child|childrens?) (cycle|bike|bicycle)s?\b/g, 'kids cycle'],
];
const ours = (q: string) => PHRASES.reduce((said, [theirs, name]) => said.replace(theirs, name), q);
const SEX = /\b(for )?(men|mens|women|womens|ladies|gents|male|female)\b/g;
/** Who the gift is for → categories that make good gifts, best first. */
const FOR: [words: string[], categories: string[]][] = [
  [['wife', 'her', 'girlfriend', 'mom', 'mother', 'mum', 'mummy', 'sister', 'woman', 'women', 'bhabhi', 'daughter'], ['accessories', 'fragrance', 'bags', 'skincare', 'watches', 'makeup']],
  [['husband', 'him', 'boyfriend', 'dad', 'father', 'papa', 'brother', 'man', 'men', 'son'], ['watches', 'audio', 'grooming', 'fragrance', 'bags', 'wearables']],
  [['kid', 'kids', 'child', 'children', 'baby', 'niece', 'nephew', 'boy', 'girl'], ['toys', 'learning', 'ride-ons']],
  [['friend', 'friends', 'boss', 'colleague', 'couple', 'parents', 'teacher', 'housewarming', 'diwali', 'birthday', 'anniversary', 'christmas', 'wedding'], ['audio', 'decor', 'cookware', 'fragrance', 'accessories', 'watches']],
];
/** Made for men, so left out of gifts for her. */
const FOR_MEN = /\b(men|mens|him|sauvage|beard|trimmer|shaver)\b/;
const GIFT = new Set(['gift', 'gifts', 'gifting', 'present', 'presents']);
/** Occasions that are a gift search on their own. */
const OCCASIONS = new Set(['diwali', 'birthday', 'anniversary', 'christmas', 'wedding', 'housewarming']);
/** Whole words for things a shopper asks for. Never read as the start of a longer word: "fan" is not "fantasy", stocked or not. */
const WHOLE = new Set('fan fans kettle kettles geyser geysers iron irons heater heaters ring rings bat bats raincoat raincoats umbrella umbrellas purifier inverter stabiliser tea pen pens cap caps car cars cot cots mat mats tv ac curtain curtains carrom router routers lehenga lehengas sherwani dupatta heels slippers printer printers modem blinds sofa stove juicer toaster tripod drone drones'.split(' '));
/** Words from the names of the store's own shelves: the first place to look for a misspelt word. */
const SHELF_WORDS = [...new Set([...TAXONOMY.all.flatMap((n) => norm(n.name).split(' ')).flatMap((w) => [w, w.replace(/s$/, ''), w.replace(/es$/, '')]), ...Object.keys(SAME), 'leather', 'cotton', 'wooden', 'wireless'])].filter((w) => w.length > 3);
const EXTRA = [...Object.keys(SAME), ...GIFT, ...FOR.flatMap(([w]) => w), ...NOISE];

export interface Plan {
  /** full-text query; null when the search is a budget or a gift idea only */
  match: string | null;
  /** what was asked for, budget and small words left out: "coffee under 500" → "coffee" */
  about: string;
  /** each word asked for, with the other forms it may take in a product's name */
  named: string[][];
  /** hand-mixed products, best first */
  ranks: number[] | null;
  max: number | null;
  cheapestFirst: boolean;
  corrected: string | null;
  empty: boolean;
}

/** Every word the products use, kept for spelling: looked up by first letter. */
export class Vocabulary {
  private byLetter = new Map<string, string[]>();
  private readonly all: Set<string>;
  constructor(words: Iterable<string>) {
    this.all = new Set([...words, ...EXTRA]);
    for (const w of this.all) {
      if (w.length < 3 || /\d/.test(w)) continue;
      const list = this.byLetter.get(w[0]!);
      if (list) list.push(w);
      else this.byLetter.set(w[0]!, [w]);
    }
    for (const l of this.byLetter.values()) l.sort();
  }
  has(word: string) {
    return this.all.has(word);
  }
  /** `typing`: the word may be unfinished, so the start of a known word is left alone. */
  correct(word: string, typing: boolean) {
    if (this.has(word) || WHOLE.has(word) || SAME[word]) return word;
    if (!typing && word.length > 3 && !SHELF_WORDS.some((w) => w.startsWith(word))) {
      const near = correctWord(word, SHELF_WORDS);
      if (near !== word) return near;
    }
    const list = this.byLetter.get(word[0] ?? '');
    if (!list) return word;
    // Short words are too easily something else: "zara" is not "zari".
    if (word.length < 5) return word;
    if (!typing) {
      const near = correctWord(word, list, 1, false);
      if (near !== word) return near;
    }
    // Already a word, or the start of one: a quick look in the sorted list.
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid]! < word) lo = mid + 1;
      else hi = mid;
    }
    return list[lo]?.startsWith(word) ? word : correctWord(word, list);
  }
}

const term = (w: string) =>
  w.split(/[.₹]/).filter(Boolean).map((x) => `"${x}"*`).join(' AND ');
/** The word itself, one or many. */
const forms = (w: string) => {
  const one = w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
  return [...new Set([w, one, `${one}s`, `${one}es`])];
};

/** Turns what was typed into a query: spelling, budgets ("under 5,000") and gift ideas ("gift for her"). */
export function planSearch(s: Store, typed: string, typing = false): Plan {
  // A brand written with an ampersand is searched as one word.
  const raw = typed.replace(/[a-z0-9]+(?:(?:&| and | & )[a-z0-9]+)+/gi, (w) => joined(w.replace(/ and | & /gi, '&')).find((j) => s.vocabulary.has(j)) ?? w);
  const { max, bare, rest } = budgetOf(ours(norm(raw.replace(/(\d),(?=\d)/g, '$1'))));
  const find = (most: number | null) => {
    const exact = within(s, most, rest, false, typing);
    if (!typing) return exact.empty ? within(s, most, rest, true, false) : exact;
    // Still typing: "app" is on its way to "apple".
    const open = within(s, most, rest, true, true);
    return open.empty ? exact : open;
  };
  const all = find(max);
  // Few names say who a thing is for, so "mens watch" falls back to watches.
  const anyone = rest.replace(SEX, ' ').trim();
  const first = all.empty && !typing && anyone && anyone !== rest.trim() ? planSearch(s, `${anyone}${max === null ? '' : ` under ${max} points`}`) : all;
  if (!first.empty || max === null) return first;
  // Nothing at that many points: read a bare number as rupees, then show the nearest prices above it.
  const rupees = bare ? find(max * 5) : first;
  if (!rupees.empty) return rupees;
  return { ...find(null), cheapestFirst: true };
}

/** `open`: a word also matches longer words that start with it. */
function within(s: Store, max: number | null, rest: string, open: boolean, typing: boolean): Plan {
  const typed = rest.split(' ').filter(Boolean).slice(0, 12);
  const spelt = typed.map((w) => s.vocabulary.correct(w, typing));
  const corrected = spelt.some((w, i) => w !== typed[i]) ? spelt.join(' ') : null;
  const words = ours(spelt.join(' ')).split(' ').filter(Boolean);
  const who = FOR.find(([names]) => words.some((w) => names.includes(w)));
  const gift = words.some((w) => GIFT.has(w)) || (!!who && (words.includes('for') || words.every((w) => NOISE.has(w) || OCCASIONS.has(w))));
  const wanted = words.filter((w) => !NOISE.has(w) && !(gift && (GIFT.has(w) || OCCASIONS.has(w) || who?.[0].includes(w))));

  let match: string | null =
    wanted
      .map((w) => {
        const stem = w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w;
        const same = SAME[w] ?? (typing && w.length > 4 ? SAME[Object.keys(SAME).find((k) => k.startsWith(w)) ?? ''] : undefined);
        const whole = forms(w).filter((f) => s.vocabulary.has(f));
        const loose = w.length > 1 && !WHOLE.has(w) && !SAME[w] && (open || !whole.length || /[.₹\d]/.test(w));
        const own = loose ? term(stem) : (whole.length ? whole : [w]).map((f) => `"${f}"`).join(' OR ');
        if (!own) return '';
        return `(${[own, ...(same?.split(' ').flatMap(forms).map((x) => `"${x}"`) ?? [])].join(' OR ')})`;
      })
      .filter(Boolean)
      .join(' AND ') || null;

  const some = (m: string | null) =>
    !!s.db.prepare(m ? `SELECT 1 FROM words JOIN p ON p.rank = words.rowid WHERE words MATCH ?${max === null ? '' : ' AND points <= ?'} LIMIT 1` : `SELECT 1 FROM p WHERE points <= ? LIMIT 1`).get(...(m ? [m] : []), ...(max === null ? (m ? [] : [Number.MAX_SAFE_INTEGER]) : [max]));

  let ranks: number[] | null = null;
  if (gift) {
    if (match && !some(match)) match = null;
    // One from each category in turn, so the ideas stay varied.
    const lanes = (who?.[1] ?? FOR.at(-1)![1]).map((id) => {
      const node = s.node(id)!;
      const rows: Row[] = match
        ? s.db.prepare(`SELECT p.rank, card FROM words JOIN p ON p.rank = words.rowid JOIN doc ON doc.rank = p.rank WHERE words MATCH ? AND c = ? AND oos = 0 AND points <= ? ORDER BY words.rowid LIMIT 40`).all(match, node.k, max ?? Number.MAX_SAFE_INTEGER)
        : s.db.prepare(`SELECT p.rank, card FROM p JOIN doc ON doc.rank = p.rank WHERE c = ? AND oos = 0 AND points <= ? ORDER BY p.rank LIMIT 40`).all(node.k, max ?? Number.MAX_SAFE_INTEGER);
      return rows.filter((r) => who !== FOR[0] || !FOR_MEN.test(norm((JSON.parse(r.card as string) as { name: string }).name))).map((r) => r.rank as number);
    });
    ranks = [];
    for (let i = 0; lanes.some((l) => l[i]); i++) for (const l of lanes) if (l[i]) ranks.push(l[i]!);
    if (!ranks.length && wanted.length) ranks = null;
  }
  const empty = ranks ? !ranks.length : match || max !== null ? !some(match) : true;
  const named = wanted.map((w) => [...forms(w), ...(SAME[w]?.split(' ').flatMap(forms) ?? [])].filter((f) => /^[a-z0-9]+$/.test(f)));
  return { match, about: wanted.join(' '), named, ranks, max, cheapestFirst: false, corrected: empty ? null : corrected, empty };
}
