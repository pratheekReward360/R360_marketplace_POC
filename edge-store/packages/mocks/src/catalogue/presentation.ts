import { TAXONOMY, type Node } from './taxonomy';

/**
 * How each kind of product is shown (docs/DEPARTMENT-DESIGN.md): which facts go on the card, which ones filter, and in
 * what order. Read on the server only, so no screen holds a list of categories.
 */
export type ShelfType = 'worn' | 'compared' | 'sized' | 'used-up' | 'by-age' | 'read' | 'for-a-job';
export interface Look {
  type: ShelfType;
  /** the two facts on the card */
  card: string[];
  /** the facts to filter on, first two above Brand */
  filters: string[];
}

/** type; card facts; filter facts */
const RULES: Record<string, string> = {
  phones: 'compared; Storage, Screen size; Storage, Memory, Screen size, Battery, Network',
  tablets: 'compared; Storage, Screen size; Storage, Memory, Screen size, Battery, Network',
  'phone-accessories': 'compared; Capacity, Power; Capacity, Power, Fits, Material, Colour',
  computers: 'compared; Memory, Storage; Processor, Memory, Storage, Screen size, Weight',
  audio: 'compared; Type, Battery life; Type, Connection, Noise cancelling, Battery life, Water resistance',
  wearables: 'compared; Case size, Battery life; Case size, Works with, Battery life, GPS, Water resistance',
  'tv-gaming': 'compared; Works with, Connection; Works with, Connection, Type, Storage',
  cameras: 'compared; Sensor, Video; Sensor, Mount, Video, Stabiliser, Weight',
  'smart-home': 'compared; Type, Connection; Type, Works with, Connection, Power source, Resolution',
  appliances: 'compared; Capacity, Power; Type, Capacity, Power, Programmes, Colour',
  cookware: 'for-a-job; Capacity, Material; Material, Capacity, Works on, Pieces, Care',
  decor: 'sized; Material, Dimensions; Type, Material, Colour, Power source',
  'bed-bath': 'sized; Size, Material; Size, Material, Thread count, Pieces, Colour',
  'home-storage': 'sized; Dimensions, Material; Type, Material, Capacity, Tiers',
  watches: 'worn; Movement, Case size; For, Movement, Case size, Strap, Water resistance',
  footwear: 'worn; For, Use; Size, For, Use, Upper, Closure',
  bags: 'worn; Material, Fits; Style, Material, For, Closure, Colour',
  accessories: 'worn; Material, Finish; For, Material, Style, Finish, Stone',
  fragrance: 'used-up; Type, Pack size; For, Type, Scent family, Pack size',
  grooming: 'compared; Use, Battery life; For, Use, Power source, Battery life, Wet and dry',
  skincare: 'used-up; Skin type, Pack size; Skin type, Format, Key ingredient, Fragrance, Pack size',
  makeup: 'used-up; Finish, Shade; Format, Finish, Shade family, Coverage',
  'bath-body': 'used-up; Scent, Pack size; Format, Scent, Skin type, Pack size',
  luggage: 'sized; Capacity, Weight; Luggage size, Shell, Capacity, Wheels, Lock',
  backpacks: 'sized; Capacity, Fits; Capacity, Fits, Use, Material',
  'accessories-travel': 'for-a-job; Material, Pieces; Type, Material, Pieces, Colour',
  toys: 'by-age; Ages, Pieces; Ages, Type, Character, Material, Power source',
  learning: 'by-age; Ages, Pieces; Ages, Players, Pieces, Theme, Material',
  'ride-ons': 'by-age; Ages, Wheel size; Ages, Wheel size, Wheels, Frame, Brakes',
  school: 'by-age; Ages, Capacity; Ages, Capacity, Material, Theme',
  fitness: 'for-a-job; Weight, Material; Type, Weight, Material, Thickness, Level',
  sports: 'for-a-job; Size, Material; Size, Level, Material, Weight, For',
  outdoor: 'compared; Wheel size, Gears; Wheel size, For, Frame, Gears, Brakes',
  sportswear: 'worn; For, Material; Size, For, Material, Fit, Use',
  refrigerators: 'compared; Capacity, Energy rating; Capacity, Energy rating, Compressor, Colour',
  'laundry-machines': 'compared; Capacity, Energy rating; Capacity, Energy rating, Spin speed, Programmes',
  'air-conditioners': 'compared; Cooling capacity, Energy rating; Cooling capacity, Energy rating, Compressor, Coil',
  'kitchen-large': 'compared; Capacity, Type; Type, Capacity, Power, Colour',
  'living-furniture': 'sized; Seats, Material; Seats, Material, Colour, Assembly',
  'bedroom-furniture': 'sized; Size, Material; Size, Material, Storage type, Colour, Assembly',
  'dining-furniture': 'sized; Seats, Material; Seats, Material, Shape, Colour',
  'office-furniture': 'sized; Dimensions, Material; Material, Adjustable, Colour, Assembly',
  'outdoor-furniture': 'sized; Seats, Material; Seats, Material, Folding, Max user weight',
  'oral-care': 'used-up; Flavour, Pack size; Flavour, Format, Fluoride, For, Pack size',
  writing: 'for-a-job; Tip size, Ink colour; Tip size, Ink colour, Refillable, Material, Pieces',
  paper: 'for-a-job; Paper size, Ruling; Paper size, Ruling, Pages, Cover',
  desk: 'for-a-job; Material, Pieces; Type, Material, Colour, Pieces',
  'art-supplies': 'for-a-job; Pieces, Type; Type, Pieces, Paper size, Level',
  'personal-care': 'for-a-job; Size, Material; Size, Material, Pieces, Colour',

  // Sub-categories that differ from their category
  'computers-power-strips': 'for-a-job; Material, Finish; Type, Material, Finish, Colour',
  'audio-studio-monitors': 'compared; Type, Connection; Type, Connection, Channels, Power',
  'audio-audio-interfaces': 'compared; Type, Connection; Type, Connection, Channels, Power',
  'audio-microphone-stands': 'for-a-job; Type, Material; Type, Material, Colour',
  'cameras-dash-cams': 'compared; Resolution, Channels; Resolution, Channels, Connection, Screen size',
  'decor-outdoor-lights': 'sized; Material, Dimensions; Type, Material, Power source',
  'outdoor-furniture-patio-umbrellas': 'sized; Material, Dimensions; Type, Material, Colour',
  'appliances-pressure-washers': 'compared; Power, Power source; Power, Power source, Capacity, Weight',
  'luggage-bike-touring-bags': 'sized; Capacity, Material; Type, Capacity, Material, Colour',
  'personal-care-weighing-scales': 'compared; Type, Power source; Type, Power source, Connection, Readings stored',
  'personal-care-heating-pads': 'for-a-job; Size, Material; Size, Material, Power source',
  'personal-care-baby-skincare': 'used-up; Pack size, Fragrance; Format, Fragrance, Pack size, Ages',
  'personal-care-wet-wipes': 'used-up; Pack size, Fragrance; Format, Fragrance, Pack size, Ages',
  'fitness-sports-nutrition': 'used-up; Flavour, Pack size; Format, Flavour, Food type, For, Pack size',
  'fitness-knee-supports': 'for-a-job; Size, Material; Size, Worn on, Material',
  'phones-cases-covers': 'for-a-job; Fits, Material; Fits, Material, Colour',
  'phones-screen-protectors': 'for-a-job; Fits, Material; Fits, Material, Colour',
  'phones-phone-holders': 'for-a-job; Fits, Material; Fits, Material, Colour',
  'phones-chargers-cables': 'compared; Capacity, Power; Capacity, Power, Connector',
  'phones-power-banks': 'compared; Capacity, Power; Capacity, Power, Connector',
  'computers-monitors': 'compared; Screen size, Resolution; Screen size, Resolution, Refresh rate, Panel',
  'computers-printers-scanners': 'compared; Functions, Print type; Functions, Print type, Connection',
  'computers-keyboards-mice': 'compared; Type, Connection; Type, Connection, Works with',
  'computers-webcams': 'compared; Type, Connection; Type, Connection, Works with',
  'computers-wi-fi-networking': 'compared; Type, Connection; Type, Connection, Works with',
  'computers-laptop-accessories': 'compared; Type, Connection; Type, Connection, Works with',
  'computers-computer-parts': 'compared; Type, Connection; Type, Connection, Works with',
  'computers-storage-drives': 'compared; Capacity, Type; Capacity, Type, Speed, Connector',
  'tv-gaming-televisions': 'compared; Screen size, Panel; Screen size, Panel, Resolution, Refresh rate, Smart TV',
  'tv-gaming-projectors': 'compared; Screen size, Panel; Screen size, Panel, Resolution, Refresh rate, Smart TV',
  'tv-gaming-video-games': 'by-age; Works with, Ages; Works with, Genre, Ages, Players',
  'cameras-lenses': 'compared; Mount, Focal length; Mount, Focal length, Aperture',
  'cameras-memory-cards': 'compared; Capacity, Speed; Capacity, Speed, Type',
  'cameras-tripods-gimbals': 'for-a-job; Material, Weight; Type, Material, Max load, Weight',
  'cameras-camera-bags': 'for-a-job; Material, Weight; Type, Material, Max load, Weight',
  'decor-candles-home-fragrance': 'used-up; Scent, Burn time; Scent, Burn time, Pack size',
  'decor-plants-planters': 'sized; Light, Water; Light, Water, Plant height, Pot',
  'accessories-sunglasses': 'worn; Shape, Lens; For, Shape, Frame, Lens',
  'accessories-gold-silver-coins': 'worn; Weight, Purity; Weight, Purity, Material',
  'grooming-shampoo-conditioner': 'used-up; Hair type, Pack size; Hair type, Format, Key ingredient, Pack size',
  'grooming-hair-oils': 'used-up; Hair type, Pack size; Hair type, Format, Key ingredient, Pack size',
  'grooming-hair-colour': 'used-up; Hair type, Pack size; Hair type, Format, Key ingredient, Pack size',
  'grooming-razors-shaving-kits': 'used-up; Hair type, Pack size; Hair type, Format, Key ingredient, Pack size',
  'skincare-sunscreen': 'used-up; SPF, Pack size; SPF, Skin type, Format, Pack size',
  'fitness-treadmills-cycles': 'compared; Type, Max user weight; Type, Max user weight, Power, Folding',
  'fitness-home-gyms': 'compared; Type, Max user weight; Type, Max user weight, Power, Folding',
  'outdoor-electric-cycles': 'compared; Range, Top speed; Range, Top speed, Folding, Max user weight',
  'outdoor-electric-scooters': 'compared; Range, Top speed; Range, Top speed, Folding, Max user weight',
  'outdoor-tents-camping': 'for-a-job; Sleeps, Weight; Sleeps, Weight, Material, Season',
  'outdoor-hiking-gear': 'for-a-job; Sleeps, Weight; Sleeps, Weight, Material, Season',
  'outdoor-kayaks-water-sports': 'for-a-job; Sleeps, Weight; Sleeps, Weight, Material, Season',
  'air-conditioners-air-coolers': 'compared; Capacity, Power; Capacity, Power, Type',
  'kitchen-large-chimneys': 'compared; Width, Suction; Width, Suction, Type, Filter',
  'kitchen-large-hobs-cooktops': 'compared; Burners, Type; Burners, Type, Width, Material',
  'kitchen-large-dishwashers': 'compared; Place settings, Energy rating; Place settings, Type, Programmes',
  'living-furniture-coffee-tables': 'sized; Dimensions, Material; Material, Colour, Tiers, Assembly',
  'living-furniture-tv-units': 'sized; Dimensions, Material; Material, Colour, Shelves, Assembly',
  'living-furniture-bookshelves': 'sized; Dimensions, Material; Material, Colour, Shelves, Assembly',
  'bedroom-furniture-mattresses': 'sized; Size, Firmness; Size, Firmness, Thickness, Material',
  'oral-care-water-flossers': 'compared; Capacity, Battery life; Capacity, Battery life, Programmes',
};

const LOOKS = new Map(
  Object.entries(RULES).map(([id, rule]) => {
    if (!TAXONOMY.byId.has(id)) throw new Error(`No category ${id}`);
    const [type, card, filters] = rule.split('; ');
    return [id, { type: type as ShelfType, card: card!.split(', '), filters: filters!.split(', ') }] as const;
  }),
);

/** A department holds many kinds of product, so it has no look of its own. */
export function lookOf(n: Node): Look | null {
  return LOOKS.get(n.id) ?? (n.level === 3 ? LOOKS.get(n.parent!.id)! : null);
}

/* ---------------- What the member reads ---------------- */

type Spec = readonly [label: string, value: string];
/** What fits on one line of a phone card. */
const CARD_LINE = 26;
const plain = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim()} `;

/** The line under the name on a card: up to two facts the name does not already say. */
/** True, but no help on a card. */
const SAYS_NOTHING = new Set(['Yes', 'No', 'All', 'One size', 'Other', 'Standard', 'Basic', 'Floor', 'Urban', 'Sport']);

/** Facts that read as half a sentence on their own. */
const WITH_LABEL: Record<string, string> = { Coverage: 'coverage', 'Body shape': 'shape' };

/** Facts that make no sense without their label. */
const NEEDS_LABEL = new Set(['Closure', 'Assembly', 'Adjustable', 'Folding', 'Organic', 'Refillable', 'Smart TV', 'Lock', 'Care']);

export function factLine(look: Look, name: string, specs: readonly Spec[]): string | null {
  const said = plain(name);
  const squashed = said.replace(/ /g, '');
  const value = (label: string) => {
    const v = specs.find(([l]) => l === label)?.[1];
    return v && !SAYS_NOTHING.has(v) && v.length <= CARD_LINE && !said.includes(plain(v)) && !(/\d/.test(v) && squashed.includes(plain(v).replace(/ /g, ''))) ? (WITH_LABEL[label] && v.length + WITH_LABEL[label].length < CARD_LINE ? `${v} ${WITH_LABEL[label]}` : v) : null;
  };
  const [a, b] = look.card.map(value);
  if (a && b && a !== b && a.length + b.length + 3 <= CARD_LINE) return `${a} · ${b}`;
  return a ?? b ?? look.filters.filter((l) => !NEEDS_LABEL.has(l)).map(value).find(Boolean) ?? null;
}

/** The four facts next to the price on a product page. `shown` are labels the page already carries elsewhere. */
export function keyFacts(look: Look, specs: readonly Spec[], shown: string[]): { label: string; value: string }[] {
  const has = (label: string) => !shown.includes(label) && specs.some(([l, v]) => l === label && v.length <= 60);
  const labels = [...new Set([...look.card, ...look.filters])].filter(has).slice(0, 4);
  const must = look.type === 'sized' ? 'Dimensions' : look.type === 'used-up' ? 'Food type' : null;
  if (must && has(must) && !labels.includes(must)) labels.splice(3, 1, must);
  return labels.length < 2 ? [] : labels.map((label) => ({ label, value: specs.find(([l]) => l === label)![1] }));
}

/* ---------------- Number bands for the filters ---------------- */

const under = (n: number, unit: string) => `Under ${n} ${unit}`;

/** "750 ml" → 0.75 when asked for litres. Null when the value is not one plain number with that unit. */
function amount(value: string, units: Record<string, number>): number | null {
  const m = /^([\d,]+(?:\.\d+)?)\s*([a-z]+)$/i.exec(value.trim());
  const by = m && units[m[2]!.toLowerCase()];
  return by ? Number(m[1]!.replace(/,/g, '')) * by : null;
}
/** Edges [100, 250] → "Under 100 g", "100 to 249 g", "250 g and above". `step` is the gap between bands. */
function steps(n: number, edges: number[], unit: string, step = 1): string {
  const i = edges.findIndex((e) => n < e);
  if (i === 0) return under(edges[0]!, unit);
  if (i === -1) return `${edges.at(-1)} ${unit} and above`;
  return `${edges[i - 1]} to ${Number((edges[i]! - step).toFixed(1))} ${unit}`;
}
/** Tops [32, 43] → "Up to 32 inch", "33 to 43 inch", "Over 43 inch". */
function tops(n: number, ends: number[], unit: string, step = 1): string {
  const i = ends.findIndex((e) => n <= e);
  if (i === 0) return `Up to ${ends[0]} ${unit}`;
  if (i === -1) return `Over ${ends.at(-1)} ${unit}`;
  return `${Number((ends[i - 1]! + step).toFixed(1))} to ${ends[i]} ${unit}`;
}

/* ---------------- One wording for each filter value ---------------- */

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const parts = (v: string) => v.split(/,| and | or |\//).map((x) => upper(x.trim())).filter(Boolean);
/** The names from a list that a value mentions. */
const mentions = (v: string, names: [RegExp, string][]) => names.filter(([re]) => re.test(v)).map(([, n]) => n);

const PLAYS_ON: [RegExp, string][] = [
  [/PS5|playstation 5/i, 'PS5'], [/PS4|playstation 4/i, 'PS4'], [/PS3/i, 'PS3'], [/Xbox/i, 'Xbox'], [/Switch 2/i, 'Nintendo Switch 2'], [/Switch(?! 2)/i, 'Nintendo Switch'],
  [/\bPC\b|Windows/i, 'PC'], [/\bMac/i, 'Mac'], [/Android/i, 'Android'], [/iOS|iPhone/i, 'iOS'],
];
const ADJUSTS: [RegExp, string][] = [[/height/i, 'Height'], [/arm/i, 'Arms'], [/headrest/i, 'Headrest'], [/lumbar/i, 'Lumbar support'], [/recline/i, 'Recline'], [/tilt/i, 'Tilt']];
/** The youngest age of each band, in years. */
const AGE_BANDS: [from: number, name: string][] = [[0, 'Under 1 year'], [1, '1 to 2 years'], [3, '3 to 4 years'], [5, '5 to 7 years'], [8, '8 to 11 years'], [12, '12 years and up']];

/** "2-3Y", "2Y", "12M" → one set of bands, by the largest age the size fits. */
function babySize(v: string): string {
  if (/^(NB|EB|TB|1M|Newborn)$/i.test(v)) return 'Newborn';
  const m = /^(?:(\d+)-)?(\d+)\s*(M|Y)$/i.exec(v);
  if (!m) return v;
  const months = Number(m[2]) * (/y/i.test(m[3]!) ? 12 : 1);
  if (months <= 6) return 'Up to 6 months';
  if (months <= 12) return '6 to 12 months';
  return `${Math.ceil(months / 12) - 1} to ${Math.ceil(months / 12)} years`;
}
function sizeOf(v: string, c: string, leaf: string): string {
  if (c === 'footwear') return /^\d+(\.5)?$/.test(v) ? `${Number(v) < 20 ? 'UK' : 'EU'} ${v}` : v;
  if (c === 'kids-clothing' && leaf !== 'kids-clothing-kids-shoes') return babySize(v);
  return v === '2XL' ? 'XXL' : v === '2XS' ? 'XXS' : v === '3XS' ? 'XXXS' : v === 'One size' ? 'Free size' : v;
}

/** What the filters offer for one fact of a product: none, one or several values. A mouse with three ways to connect is found under each. */
export function filterValues(label: string, value: string, leaf: Node): string[] {
  const c = leaf.parent!.id;
  const some = (found: string[]) => (found.length ? [...new Set(found)] : [value]);
  switch (label) {
    case 'Size':
      return [sizeOf(value, c, leaf.id)];
    case 'Connection':
      if (c === 'audio') return some(parts(value).map((x) => (x === 'Bluetooth' ? 'Wireless' : x)));
      if (c === 'tv-gaming') return some(mentions(value, [[/2\.4|wireless|nearlink/i, 'Wireless'], [/bluetooth/i, 'Bluetooth'], [/wired|usb/i, 'Wired'], [/hdmi/i, 'HDMI'], [/wi-?fi/i, 'Wi-Fi']]));
      return some(parts(value));
    case 'Works with':
      if (c === 'tv-gaming') return some(mentions(value, PLAYS_ON));
      if (c === 'smart-home') return some(parts(value));
      return [value];
    case 'Adjustable':
      return some(mentions(value, ADJUSTS));
    case 'Certification':
      return some(parts(value));
    case 'Shell':
      return /polycarb|polyprop|abs/i.test(value) ? ['Hard shell', value] : /^hard/i.test(value) ? ['Hard shell'] : ['Soft'];
    case 'Wheels':
      if (c !== 'luggage') return [value];
      return some(mentions(value, [[/dual|double|8/i, 'Double wheels'], [/spinner/i, 'Spinner wheels']]));
    case 'Lock':
      return some(mentions(value, [[/tsa/i, 'TSA'], [/combination|number/i, 'Combination']]));
    case 'Video':
      return [/^\d+(\.\d+)?K/.exec(value)?.[0] ?? value];
    case 'Finish':
      if (c === 'accessories') return some(mentions(value, [[/gold.*plated/i, 'Gold plated'], [/gold-?tone/i, 'Gold tone'], [/rhodium/i, 'Rhodium plated']]));
      return c === 'makeup' ? parts(value) : [value];
    case 'Style':
      return c === 'accessories' && /pendant/i.test(value) ? ['Pendant'] : c === 'accessories' && /necklace/i.test(value) ? ['Necklace'] : [value];
    case 'Strap':
      return [/steel/i.test(value) ? 'Stainless steel' : /rubber/i.test(value) ? 'Rubber' : value];
    case 'Type':
      if (c !== 'kitchen-large') return [value];
      return some([...mentions(value, [[/\bgas\b/i, 'Gas'], [/induction/i, 'Induction']]), ...parts(value.replace(/ (gas|induction)$/i, '')).filter((x) => !/^gas/i.test(x))]);
    case 'Paper size':
      return /\bmm\b|x .*cm/.test(value) ? [] : [value];
    case 'Fits':
      return c === 'car-accessories' ? [/phone|magsafe/i.test(value) ? 'Phones' : /bike/i.test(value) ? 'Bikes' : value] : [value];
    case 'Ages': {
      const m = /^([\d.]+)(?:\s+(months?|years?))?(?:\s+to\s+([\d.]+))?\s*(months?|years?)?/i.exec(value);
      if (!m || !(m[2] ?? m[4])) return [value];
      const years = (n: string, unit?: string) => Number(n) / (/month/i.test(unit ?? '') ? 12 : 1);
      const from = years(m[1]!, m[2] ?? m[4]);
      // "3 years and up": the band it starts in and the next, not every age after.
      const first = AGE_BANDS.findLastIndex(([a]) => a <= from);
      const last = m[3] ? AGE_BANDS.findLastIndex(([a]) => a < years(m[3]!, m[4])) : Math.min(first + 1, AGE_BANDS.length - 1);
      return AGE_BANDS.slice(first, Math.max(first, last) + 1).map(([, n]) => n);
    }
    default:
      return [filterValue(label, value, leaf)];
  }
}

/** A band for numbers that vary from product to product, or the value itself. */
function filterValue(label: string, value: string, leaf: Node): string {
  const c = leaf.parent!.id;
  const as = (units: Record<string, number>, make: (n: number) => string) => {
    const n = amount(value, units);
    return n === null ? value : make(n);
  };
  switch (label) {
    case 'Screen size':
      if (leaf.id === 'tv-gaming-televisions') return as({ inch: 1 }, (n) => tops(n, [32, 43, 55, 65], 'inch'));
      if (leaf.id === 'phones-smartphones') return as({ inch: 1 }, (n) => tops(Math.round(n * 10) / 10, [6.3, 6.6], 'inch', 0.1));
      if (leaf.id === 'phones-tablets') return as({ inch: 1 }, (n) => tops(Math.round(n * 10) / 10, [11, 12.5], 'inch', 0.1));
      if (c === 'computers') return as({ inch: 1 }, (n) => tops(n, [14, 16, 24, 27], 'inch', 0.1));
      return value;
    case 'Battery':
      return as({ mah: 1 }, (n) => steps(n, [5000, 7000, 9000], 'mAh'));
    case 'Spin speed':
      return as({ rpm: 1 }, (n) => tops(n, [800, 1200], 'rpm'));
    case 'Programmes':
      return as({ programmes: 1 }, (n) => tops(n, [5, 10, 15], 'programmes'));
    case 'Cooling capacity':
      return as({ ton: 1 }, (n) => tops(n, [1, 1.5], 'ton', 0.1));
    case 'Suction': {
      const n = parseFloat(value);
      return n ? steps(n, [1200, 1400], 'm³/hr') : value;
    }
    case 'Capacity':
      if (c === 'refrigerators') return as({ l: 1 }, (n) => steps(n, [200, 300, 500], 'L'));
      if (c === 'laundry-machines') return as({ kg: 1 }, (n) => tops(n, [7, 8, 9], 'kg', 0.1));
      if (c === 'luggage' || c === 'backpacks') return as({ l: 1 }, (n) => steps(n, [20, 35, 60], 'L'));
      if (c === 'cookware' || c === 'appliances') return as({ l: 1, ml: 0.001 }, (n) => steps(n, [1, 3, 6], 'L', 0.1));
      return value;
    case 'Battery life': {
      // A trimmer runs for minutes, a speaker for hours: grooming gets its own bands.
      const minutes = amount(value, { minute: 1, minutes: 1, hour: 60, hours: 60 });
      if (minutes !== null && c === 'grooming') return tops(minutes, [60, 120], 'minutes');
      const hours = minutes === null ? null : minutes / 60;
      if (hours !== null) return hours > 24 ? 'Over 24 hours' : hours < 10 ? 'Under 10 hours' : '10 to 24 hours';
      return as({ day: 1, days: 1 }, (n) => tops(n, [2, 7], 'days'));
    }
    case 'Pack size': {
      const g = amount(value, { g: 1, kg: 1000 });
      if (g !== null) return g >= 1000 ? '1 kg and above' : steps(g, [100, 250, 500, 1000], 'g');
      const ml = amount(value, { ml: 1, l: 1000 });
      return ml === null ? value : ml >= 1000 ? '1 L and above' : steps(ml, [100, 250, 500, 1000], 'ml');
    }
    case 'Case size':
      return as({ mm: 1 }, (n) => (n < 36 ? 'Under 36 mm' : tops(Math.round(n), [35, 40, 44], 'mm')));
    case 'Pages':
      return as({ pages: 1 }, (n) => steps(n, [200, 400], 'pages'));
    case 'Power':
      return as({ w: 1 }, (n) => steps(n, [500, 1000, 2000], 'W'));
    default:
      return value;
  }
}

const SIZES = ['XXXS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', '5XL', 'Cabin', 'Extra small', 'Small', 'Medium', 'Large', 'Extra large', 'Single', 'Double', 'Queen', 'King', 'Set'];
/** Numbers low to high and sizes small to large; null for words, which go by how many products they have. */
export function orderOf(value: string): number | null {
  if (value === 'From birth' || value === 'Newborn') return -1;
  const size = SIZES.indexOf(value);
  if (size >= 0) return size;
  const m = /^(up to |under |over |uk |eu |us )?(\d+(?:\.\d+)?)\s*(tb|kg|l\b)?/i.exec(value);
  if (!m) return null;
  // Ages: months come before years.
  const n = (Number(m[2]) * (m[3] ? 1000 : 1)) / (/month/i.test(value) ? 12 : 1);
  return /^(up|un)/i.test(m[1] ?? '') ? n - 0.5 : /^ov/i.test(m[1] ?? '') ? n + 0.5 : n;
}

/** The product that stands for a place on its tile, where the first one has a scene behind it. */
export const TILE_PRODUCTS: Record<string, string> = {
  'cameras': 'canon-eos-r50-with-18-45-mm-lens',
  'cameras-mirrorless-dslr': 'canon-eos-r50-with-18-45-mm-lens',
  'decor-vases-showpieces': 'chumbak-florentine-ceramic-vase',
  'bed-bath': 'ikea-stockholm-cushion-cover',
  'bed-bath-bedsheets': 'livpure-sleep-cotton-fitted-bedsheet-set-grey-single',
  'bed-bath-cushions-covers': 'ikea-stockholm-cushion-cover',
  'bed-bath-quilts-blankets': 'lifelong-electric-under-blanket-lleub27-double',
  'bed-bath-towels': 'mytrident-urban-comfort-hand-towels-wine-set-of-2',
  'home-storage': 'chumbak-tusker-tamasha-elephant-rattan-basket',
  'home-storage-boxes-baskets': 'chumbak-tusker-tamasha-elephant-rattan-basket',
  'fashion': 'titan-edge-ceramic-watch',
  'kids': 'funskool-rubiks-cube',
  'sports-fitness': 'bowflex-selecttech-552-adjustable-dumbbells',
  'watches': 'titan-edge-ceramic-watch',
  'watches-everyday-watches': 'titan-edge-ceramic-watch',
  'bags': 'da-milano-cleo-top-handle-bag-black',
  'bags-handbags-satchels': 'da-milano-cleo-top-handle-bag-black',
  'accessories-earrings': 'isharya-tortuga-turtle-stud-earrings-green',
  'accessories-necklaces-pendants': 'isharya-pearl-darbar-statement-choker',
  'beauty-wellness': 'ajmal-white-oud-eau-de-parfum-100-ml',
  'fragrance': 'ajmal-white-oud-eau-de-parfum-100-ml',
  'fragrance-eau-de-parfum': 'ajmal-white-oud-eau-de-parfum-100-ml',
  'ride-ons': 'little-tikes-cozy-coupe',
  'ride-ons-kids-bikes': 'decathlon-btwin-16-inch-kids-bike',
  'sports': 'nivia-aura-match-football',
  'sports-cricket': 'ss-vintage-elite-kashmir-willow-bat',
  'sportswear': 'li-ning-everyday-polo-t-shirt-black',
  'sportswear-training-tops': 'li-ning-everyday-polo-t-shirt-black',
  'sportswear-shorts-tights': 'nivia-training-1-compression-shorts-black',
  'bedroom-furniture-mattresses': 'springtek-pocket-spring-memory-foam-mattress-queen-6-inch',
  'outdoor-furniture': 'orange-tree-alfresco-folding-set-2-square-chairs-and-stool',
  'desk': 'deli-mesh-desk-organiser-black',
};

/* ---------------- Department front ---------------- */

/** "Shop by one fact" on each department page: the title, and the category and label it links to. */
export const SHOP_BY: Record<string, [lead: string, accent: string, category: string, label: string]> = {
  mobile: ['Phones ', 'by screen size', 'phones', 'Screen size'],
  electronics: ['Headphones and speakers ', 'by type', 'audio', 'Type'],
  'home-kitchen': ['Cookware ', 'by material', 'cookware', 'Material'],
  fashion: ['Watches ', 'by movement', 'watches', 'Movement'],
  'beauty-wellness': ['Skincare ', 'by skin type', 'skincare', 'Skin type'],
  'travel-gear': ['Suitcases ', 'by size', 'luggage', 'Luggage size'],
  kids: ['Toys ', 'by age', 'toys', 'Ages'],
  'sports-fitness': ['Cycles ', 'by wheel size', 'outdoor', 'Wheel size'],
  'large-appliances': ['Fridges ', 'by capacity', 'refrigerators', 'Capacity'],
};
/** Departments where most things cost more than a balance. */
export const DEAR = new Set(['large-appliances']);
