import type { store } from '@edge/api';
import { ORDER, RANGE } from './store-catalogue-range';
import checkedJson from './store-checked.json';
import { STORE_PHOTOS } from './store-photos';

/**
 * Reward Store catalogue (mock). 1 pt = ₹0.20, so points = shop price × 5.
 * Photos: the brands' own product photos, brought in by scripts/import-store-photos.mjs. A product without one shows line art.
 * Other pages link to these ids, keep them: philips-smart-wifi-hero, micelo-martin-sunglasses-mm1001c5,
 * milton-aura-thermosteel-750, vega-pro-clip-cordless-hair-clipper, adidas-vibes-chill-zone-edp.
 */

type Img = store.Product['gallery'][number];
type Group = store.VariantGroup;

const L = (file: string, alt: string): Img => ({ src: `/EdgeStore/assets/products/${file}`, alt, fit: 'contain' });
/** Photos brought in with scripts/import-store-photos.mjs: square, on white, up to three real views. */
const photosOf = (id: string, alt: string): Img[] | null => {
  const n = STORE_PHOTOS[id] ?? 0;
  return n ? Array.from({ length: n }, (_, i): Img => ({ src: `/EdgeStore/assets/products/catalog/${id}${i ? `-${i + 1}` : ''}.webp`, alt: i ? `${alt}, view ${i + 1}` : alt, fit: 'cover' })) : null;
};
/** Line art that stands in until a brand photo arrives. */
const outline = (sub: string, alt: string): Img[] => [{ src: `/EdgeStore/assets/products/awaiting/${sub}.png`, alt, fit: 'cover' }];

/** What a real product page said, for each product here. `price`: read on the brand's page, on a shop's page, or still a sample. */
interface Checked {
  price: 'brand' | 'seller' | 'sample';
  inr: number;
  source: string | null;
  /** the product name, for the lists in docs */
  title: string;
  name?: string;
  brand?: string;
  description?: string;
  highlights?: string[];
  specs?: [string, string][];
  warranty?: string | null;
}
const CHECKED = checkedJson as unknown as Record<string, Checked>;
const checked = <T extends Pick<Def, 'id' | 'points'>>(d: T): T => {
  const c = CHECKED[d.id];
  if (!c) return d;
  const { price: _p, inr, source: _s, title: _t, ...facts } = c;
  return { ...d, ...facts, points: Math.round(inr) * 5 };
};

export interface Def {
  id: string;
  brand: string;
  name: string;
  category: string;
  /** sub-category id (see SUBS); the first range gets its from FIRST_RANGE_SUBS */
  sub?: string;
  points: number;
  gallery: Img[];
  days: number;
  stock?: store.ProductSummary['stock'];
  badge?: store.ProductSummary['badge'];
  /** days since it was added (for "New" sort) */
  added: number;
  /** popularity score (higher = more popular) */
  pop: number;
  description: string;
  highlights: string[];
  specs: [string, string][];
  variants?: Group[];
  warranty: string | null;
  returnDays: number;
}

/** The first range is written out in full; its photos are looked up by id. */
type Seed = Omit<Def, 'gallery'> & { gallery?: Img[] };

/** Category tiles: the lead product's photo when it has one. */
const tile = (id: string, sub: string, alt: string): Img => (photosOf(id, alt) ?? outline(sub, alt))[0]!;

export const CATEGORIES: { id: string; name: string; blurb: string; image: Img }[] = [
  { id: 'mobile', name: 'Mobile', blurb: 'Smartphones, tablets, power banks and holders', image: tile('samsung-galaxy-s25-ultra-256-gb', 'phones', 'Smartphone') },
  { id: 'electronics', name: 'Electronics', blurb: 'Laptops, audio, cameras and TVs', image: tile('sony-wh-1000xm5', 'audio', 'Headphones') },
  { id: 'home-kitchen', name: 'Home & Kitchen', blurb: 'Cookware, furniture, lighting and décor', image: tile('milton-aura-thermosteel-750', 'cookware', 'Milton bottle') },
  { id: 'fashion', name: 'Fashion Accessories', blurb: 'Watches, bags, sunglasses and jewellery', image: tile('titan-edge-ceramic-watch', 'watches', 'Watch') },
  { id: 'beauty-wellness', name: 'Beauty & Personal Care', blurb: 'Fragrances, skincare, grooming and oral care', image: tile('adidas-vibes-chill-zone-edp', 'fragrance', 'Perfume') },
  { id: 'travel-gear', name: 'Travel', blurb: 'Suitcases, backpacks and duffels', image: tile('mokobara-em-trunk', 'luggage', 'Trunk luggage') },
  { id: 'kids', name: 'Toys, Games & Stationery', blurb: 'Toys, board games, pens and notebooks', image: tile('funskool-rubiks-cube', 'learning', 'Puzzle cube') },
  { id: 'sports-fitness', name: 'Sports & Outdoors', blurb: 'Fitness, cricket, cycling and camping', image: tile('bowflex-selecttech-552-adjustable-dumbbells', 'fitness', 'Dumbbells') },
];

/** Sub-categories, in menu order. */
export const SUBS: Record<string, { id: string; name: string }[]> = {
  electronics: [
    { id: 'phones', name: 'Phones & laptops' },
    { id: 'audio', name: 'Audio' },
    { id: 'wearables', name: 'Smartwatches' },
    { id: 'tv-gaming', name: 'TV & gaming' },
    { id: 'cameras', name: 'Cameras' },
  ],
  'home-kitchen': [
    { id: 'appliances', name: 'Appliances' },
    { id: 'cookware', name: 'Cookware & dining' },
    { id: 'decor', name: 'Lighting & décor' },
  ],
  fashion: [
    { id: 'watches', name: 'Watches' },
    { id: 'footwear', name: 'Footwear' },
    { id: 'bags', name: 'Bags & wallets' },
    { id: 'accessories', name: 'Jewellery & accessories' },
  ],
  'beauty-wellness': [
    { id: 'fragrance', name: 'Fragrance' },
    { id: 'grooming', name: 'Hair & grooming' },
    { id: 'skincare', name: 'Skincare' },
    { id: 'makeup', name: 'Makeup' },
  ],
  'travel-gear': [
    { id: 'luggage', name: 'Suitcases' },
    { id: 'backpacks', name: 'Backpacks & duffels' },
    { id: 'accessories-travel', name: 'Travel accessories' },
  ],
  kids: [
    { id: 'toys', name: 'Toys' },
    { id: 'learning', name: 'Puzzles & building' },
    { id: 'ride-ons', name: 'Ride-ons' },
  ],
  'sports-fitness': [
    { id: 'fitness', name: 'Yoga & weights' },
    { id: 'sports', name: 'Cricket & racquets' },
    { id: 'outdoor', name: 'Outdoor rides' },
  ],
};

const FIRST_RANGE_SUBS: Record<string, string> = {
  'sony-wh-ch720n': 'audio', 'sony-wh-1000xm5': 'audio', 'boat-rockerz-450': 'audio', 'apple-airpods-2': 'audio', 'bose-soundlink-mini-2': 'audio', 'boat-stone-1200': 'audio',
  'apple-watch-se-44': 'wearables', 'noise-colorfit-pro-5': 'wearables', 'xbox-wireless-controller': 'tv-gaming', 'fujifilm-instax-mini-12': 'cameras', 'nikon-d7500-kit': 'cameras',
  'philips-smart-wifi-hero': 'decor', 'milton-aura-thermosteel-750': 'cookware', 'ugaoo-fiddle-leaf-fig': 'decor', 'ugaoo-aloe-vera': 'decor',
  'micelo-martin-sunglasses-mm1001c5': 'accessories', 'nike-air-max-1': 'footwear', 'puma-softride-enzo': 'footwear', 'new-balance-997h': 'footwear', 'levis-leather-bifold-wallet': 'bags', 'casio-vintage-a158wa': 'watches', 'kate-spade-round-crossbody': 'bags', 'coach-sydney-satchel': 'bags', 'puma-essentials-cap': 'accessories',
  'vega-pro-clip-cordless-hair-clipper': 'grooming', 'adidas-vibes-chill-zone-edp': 'fragrance', 'loreal-lash-paradise': 'makeup', 'lakme-9to5-lipstick': 'makeup', 'kama-kumkumadi-oil': 'skincare', 'jacques-bogart-one-man-show': 'fragrance', 'skinn-titan-celeste': 'fragrance',
  'mokobara-transit-cabin': 'luggage', 'safari-bravon-check-in-trolley': 'luggage', 'mokobara-em-trunk': 'luggage', 'hidesign-leather-weekender': 'backpacks', 'mokobara-daypack': 'backpacks', 'mokobara-card-sleeve': 'accessories-travel',
  'funskool-rubiks-cube': 'learning', 'lego-minifigures-series': 'learning', 'hot-wheels-elite-64-mercedes-benz-300-sl': 'toys', 'hamleys-plush-bear': 'toys',
};

const sizes = (from: number, to: number, out: number[] = []): Group => ({
  id: 'size',
  label: 'Size (UK)',
  options: Array.from({ length: to - from + 1 }, (_, i) => from + i).map((s) => ({ id: `uk-${s}`, label: `UK ${s}`, swatch: null, inStock: !out.includes(s), gallery: null })),
});

const FIRST_RANGE: Seed[] = [
  /* ---------------- Electronics ---------------- */
  {
    id: 'sony-wh-ch720n',
    brand: 'Sony',
    name: 'Sony WH-CH720N wireless noise-cancelling headphones',
    category: 'electronics',
    points: 44950,
    days: 2,
    stock: 'low',
    added: 60,
    pop: 98,
    description: 'Light, noise-cancelling headphones. Dual noise sensors and the Integrated Processor V1 quieten the commute, and one charge lasts a week of workdays.',
    highlights: ['Up to 35 hours of battery, 3 minutes of charge gives 1 hour', 'Dual noise sensor technology with Integrated Processor V1', 'Light at 192 g', 'Clear calls with precise voice pick-up'],
    specs: [['Type', 'Over-ear'], ['Battery life', '35 hours'], ['Connection', 'Bluetooth'], ['Noise cancelling', 'Yes'], ['Weight', '192 g'], ['Charging', 'USB-C, quick charge'], ['Warranty', '1 year'], ['In the box', 'Headphones, USB-C cable']],
    warranty: '1 year Sony India warranty',
    returnDays: 10,
  },
  {
    id: 'sony-wh-1000xm5',
    brand: 'Sony',
    name: 'Sony WH-1000XM5 wireless noise-cancelling headphones',
    category: 'electronics',
    points: 149950,
    days: 2,
    added: 120,
    pop: 90,
    description: 'Noise cancellation with eight microphones and two processors, soft-fit leather and a 30-hour battery.',
    highlights: ['Noise cancellation with Auto NC Optimiser', '30-hour battery, 3 minutes = 3 hours of play', 'Eight microphones for clear calls', 'Multipoint: switch between laptop and phone'],
    specs: [['Type', 'Over-ear'], ['Battery life', '30 hours'], ['Connection', 'Bluetooth'], ['Noise cancelling', 'Yes'], ['Weight', '250 g'], ['Drivers', '30 mm'], ['Warranty', '1 year'], ['In the box', 'Case, USB-C cable, audio cable']],
    warranty: '1 year Sony India warranty',
    returnDays: 10,
  },
  {
    id: 'boat-rockerz-450',
    brand: 'boAt',
    name: 'boAt Rockerz 450 Bluetooth on-ear headphones',
    category: 'electronics',
    points: 8495,
    days: 3,
    added: 200,
    pop: 95,
    description: 'Lightweight on-ear headphones with 40 mm drivers and boAt Signature Sound. Go wireless for 15 hours, or plug in with the AUX cable when the battery runs out.',
    highlights: ['40 mm dynamic drivers with boAt Signature Sound', 'Up to 15 hours of playback', 'Dual mode: Bluetooth and AUX', 'Padded, adjustable headband'],
    specs: [['Type', 'On-ear'], ['Battery life', '15 hours'], ['Connection', 'Bluetooth'], ['Wired option', 'AUX'], ['Weight', '170 g'], ['Drivers', '40 mm'], ['Warranty', '1 year'], ['In the box', 'Headphones, charging cable, AUX cable']],
    warranty: '1 year boAt warranty',
    returnDays: 7,
  },
  {
    id: 'apple-airpods-2',
    brand: 'Apple',
    name: 'Apple AirPods (2nd generation) with charging case',
    category: 'electronics',
    points: 64500,
    days: 2,
    added: 150,
    pop: 88,
    description: 'Quick to pair, easy to love. AirPods connect the moment you open the case and switch between your iPhone, iPad and Mac automatically.',
    highlights: ['One-tap set-up with iPhone', 'More than 24 hours of listening with the case', '“Hey Siri” for hands-free control', 'Automatic switching across Apple devices'],
    specs: [['Type', 'In-ear'], ['Battery life', '5 hours'], ['Chip', 'Apple H1'], ['Charging', 'Lightning case'], ['In the box', 'AirPods, case, cable'], ['Battery with case', '24 hours']],
    warranty: '1 year Apple India warranty',
    returnDays: 7,
  },
  {
    id: 'bose-soundlink-mini-2',
    brand: 'Bose',
    name: 'Bose SoundLink Mini II Special Edition speaker',
    category: 'electronics',
    points: 84500,
    days: 3,
    added: 240,
    pop: 70,
    description: 'Big, full sound from a speaker that fits in your hand. A machined aluminium body, 12 hours of play and a built-in mic for calls.',
    highlights: ['Deep, full sound from a compact body', 'Up to 12 hours of battery', 'Built-in speakerphone', 'USB-C charging'],
    specs: [['Type', 'Portable Bluetooth speaker'], ['Battery', 'Up to 12 hours'], ['Range', '9 m'], ['Weight', '670 g'], ['Charging', 'USB-C'], ['In the box', 'Speaker, charging cradle, cable']],
    warranty: '1 year Bose India warranty',
    returnDays: 10,
  },
  {
    id: 'boat-stone-1200',
    brand: 'boAt',
    name: 'boAt Stone 1200 portable Bluetooth speaker',
    category: 'electronics',
    points: 29950,
    days: 3,
    badge: { label: 'New', tone: 'new' },
    added: 6,
    pop: 74,
    description: 'A 14 W speaker with boAt Signature Sound, IPX7 water resistance and RGB lights. Take it to the terrace, the pool or the beach.',
    highlights: ['14 W stereo sound', 'IPX7 water and splash resistant', 'Up to 9 hours of playback', 'Pair two for TWS stereo'],
    specs: [['Battery life', '9 hours'], ['Connection', 'Bluetooth'], ['Water resistance', 'IPX7'], ['Power', '14 W'], ['Weight', '780 g'], ['Bluetooth version', '5.0'], ['Stereo pairing', 'Yes'], ['Warranty', '1 year']],
    warranty: '1 year boAt warranty',
    returnDays: 7,
  },
  {
    id: 'apple-watch-se-44',
    brand: 'Apple',
    name: 'Apple Watch SE (GPS, 44 mm) Midnight aluminium case',
    category: 'electronics',
    points: 164500,
    days: 2,
    added: 30,
    pop: 84,
    description: 'Everything you need to stay connected, active and safe. Crash Detection, Fall Detection, sleep tracking and heart-rate alerts, in a light aluminium case.',
    highlights: ['Crash Detection and Fall Detection', 'Track workouts, sleep and heart rate', 'Water resistant to 50 m', 'Up to 18 hours of battery'],
    specs: [['Case size', '44 mm'], ['Battery life', '18 hours'], ['GPS', 'Yes'], ['Water resistance', '50 m'], ['Material', 'Aluminium'], ['Screen type', 'OLED'], ['Strap', 'Sport Band, M/L'], ['Warranty', '1 year']],
    variants: [{ id: 'colour', label: 'Colour', options: [{ id: 'midnight', label: 'Midnight', swatch: '#2b2e35', inStock: true, gallery: null }, { id: 'starlight', label: 'Starlight', swatch: '#e9e2d6', inStock: false, gallery: null }] }],
    warranty: '1 year Apple India warranty',
    returnDays: 7,
  },
  {
    id: 'noise-colorfit-pro-5',
    brand: 'Noise',
    name: 'Noise ColorFit Pro 5 smartwatch with AMOLED display',
    category: 'electronics',
    points: 17495,
    days: 3,
    added: 45,
    pop: 92,
    description: 'A 1.85" AMOLED display, Bluetooth calling and 100+ sports modes. Tracks heart rate, SpO2 and sleep, and lasts up to 7 days.',
    highlights: ['1.85" AMOLED, always-on display', 'Bluetooth calling with a dial pad', 'Heart rate, SpO2, sleep and stress', 'Up to 7 days of battery'],
    specs: [['Battery life', '7 days'], ['Water resistance', 'IP68'], ['Screen size', '1.85 inch'], ['Screen type', 'AMOLED'], ['Strap', 'Metal'], ['Calls', 'Yes'], ['Sensors', 'Heart rate, SpO2'], ['Warranty', '1 year']],
    warranty: '1 year Noise warranty',
    returnDays: 7,
  },
  {
    id: 'xbox-wireless-controller',
    brand: 'Xbox',
    name: 'Xbox wireless controller, robot white',
    category: 'electronics',
    points: 26950,
    days: 2,
    added: 90,
    pop: 80,
    description: 'Textured grips, a hybrid D-pad and button mapping in the Xbox Accessories app. Works with Xbox, Windows PCs, Android and iOS.',
    highlights: ['Textured grip on triggers, bumpers and back case', 'Hybrid D-pad for precise input', 'Bluetooth for PC, Android and iOS', 'Share button for clips and screenshots'],
    specs: [['Works with', 'Xbox, PC, mobile'], ['Connection', 'Bluetooth'], ['Other connections', 'Xbox Wireless, USB-C'], ['Battery life', '40 hours'], ['Batteries', '2 x AA'], ['Audio', '3.5 mm headset jack'], ['Colour', 'White'], ['Warranty', '90 days']],
    warranty: '90 days Microsoft warranty',
    returnDays: 7,
  },
  {
    id: 'fujifilm-instax-mini-12',
    brand: 'Fujifilm',
    name: 'Fujifilm Instax Mini 12 instant camera',
    category: 'electronics',
    points: 34995,
    days: 3,
    badge: { label: 'New', tone: 'new' },
    added: 3,
    pop: 77,
    description: 'Point, shoot and hold a print in 90 seconds. Automatic exposure, a twist-to-start lens and a close-up mode for selfies.',
    highlights: ['Automatic exposure, no settings to fiddle with', 'Twist the lens to power on', 'Close-up mode for selfies and details', 'Prints credit-card-size photos'],
    specs: [['Weight', '306 g'], ['Film', 'Instax Mini'], ['Lens', '60 mm f/12.7'], ['Power source', 'Battery'], ['Batteries', '2 x AA'], ['Warranty', '1 year'], ['In the box', 'Camera, strap, batteries']],
    warranty: '1 year Fujifilm India warranty',
    returnDays: 7,
  },
  {
    id: 'nikon-d7500-kit',
    brand: 'Nikon',
    name: 'Nikon D7500 DSLR with AF-S 18-140 mm VR lens',
    category: 'electronics',
    points: 524750,
    days: 4,
    added: 300,
    pop: 52,
    description: 'The 20.9 MP sensor and EXPEED 5 engine from Nikon’s flagship, in a weather-sealed body you can carry all day. 8 fps bursts and 4K video.',
    highlights: ['20.9 MP DX sensor with EXPEED 5', '8 fps continuous shooting', '4K UHD video', 'Weather-sealed body, tilting touchscreen'],
    specs: [['Sensor', 'APS-C'], ['Video', '4K'], ['Weight', '720 g'], ['Resolution', '20.9 MP'], ['Frame rate', '30p'], ['Burst', '8 fps'], ['Lens', '18-140 mm f/3.5-5.6 VR'], ['Warranty', '2 years']],
    warranty: '2 years Nikon India warranty',
    returnDays: 7,
  },

  /* ---------------- Home & kitchen ---------------- */
  {
    id: 'philips-smart-wifi-hero',
    brand: 'Philips',
    name: 'Philips Smart Wi-Fi Hero table lamp',
    category: 'home-kitchen',
    points: 44995,
    days: 3,
    added: 75,
    pop: 93,
    description: 'Sixteen million colours and tunable white light, controlled by your phone or voice. Set a wind-down routine and the lamp dims itself at bedtime.',
    highlights: ['16 million colours and tunable white', 'Works with Alexa and Google Assistant', 'Schedules, scenes and wake-up light in the WiZ app', 'No hub needed, connects over Wi-Fi'],
    specs: [['Dimensions', 'H 22 cm'], ['Type', 'Table lamp'], ['Connection', 'Wi-Fi'], ['Power', '10 W'], ['Brightness', '620 lumens'], ['Light', 'White and colour'], ['Works with', 'Alexa, Google Assistant'], ['Warranty', '1 year']],
    warranty: '1 year Philips warranty',
    returnDays: 10,
  },
  {
    id: 'milton-aura-thermosteel-750',
    brand: 'Milton',
    name: 'Milton Aura Hot & Cold Thermosteel bottle, 750 ml',
    category: 'home-kitchen',
    points: 4675,
    days: 2,
    added: 160,
    pop: 97,
    description: 'Double-walled stainless steel keeps drinks hot or cold for 24 hours. Leak-proof lid, carry loop and a slim body that fits a car cup holder.',
    highlights: ['Hot or cold for up to 24 hours', '18/8 food-grade stainless steel', 'Leak-proof, rust-proof lid', 'Fits car cup holders'],
    specs: [['Capacity', '750 ml'], ['Material', 'Stainless steel'], ['Colour', 'Black'], ['Insulation', 'Double wall'], ['Keeps hot', '24 hours'], ['Keeps cold', '24 hours'], ['Weight', '390 g'], ['Warranty', '1 year']],
    variants: [{ id: 'colour', label: 'Colour', options: [{ id: 'black', label: 'Black', swatch: '#1b1b1d', inStock: true, gallery: null }] }],
    warranty: '1 year Milton warranty',
    returnDays: 7,
  },
  {
    id: 'ugaoo-fiddle-leaf-fig',
    brand: 'Ugaoo',
    name: 'Ugaoo fiddle leaf fig plant in a self-watering pot',
    category: 'home-kitchen',
    points: 7495,
    days: 4,
    added: 40,
    pop: 61,
    description: 'A sculptural indoor plant with big, glossy leaves. Arrives healthy in a self-watering pot, with a care card for bright, indirect light.',
    highlights: ['Grown in Ugaoo nurseries', 'Self-watering pot, water once a week', 'Care guide in the box', 'Replacement if it arrives damaged'],
    specs: [['Light', 'Bright, indirect'], ['Water', 'Once a week'], ['Plant height', '40 to 50 cm'], ['Pot', 'Self-watering'], ['Pot size', '5 inch'], ['Care guide', 'Yes']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'ugaoo-aloe-vera',
    brand: 'Ugaoo',
    name: 'Ugaoo aloe vera plant in an ivory pot',
    category: 'home-kitchen',
    points: 2995,
    days: 4,
    added: 20,
    pop: 64,
    description: 'Hard to kill and easy to love. An aloe vera in an ivory pot for your desk or windowsill.',
    highlights: ['Low care', 'Ivory planter included', 'Needs water every 2 to 3 weeks', 'Replacement if it arrives damaged'],
    specs: [['Light', 'Bright'], ['Water', 'Every 2 to 3 weeks'], ['Plant height', '20 to 25 cm'], ['Pot', 'Ivory']],
    warranty: null,
    returnDays: 0,
  },

  /* ---------------- Fashion ---------------- */
  {
    id: 'micelo-martin-sunglasses-mm1001c5',
    brand: 'Micelo Martin',
    name: 'Micelo Martin aviator sunglasses MM1001C5',
    category: 'fashion',
    points: 11400,
    gallery: [L('store/sunglasses.jpg', 'Micelo Martin aviator sunglasses')],
    days: 3,
    added: 110,
    pop: 66,
    description: 'Classic aviators with a light metal frame and gradient blue lenses that cut glare on the drive to work.',
    highlights: ['UV400 protection', 'Gradient blue lenses', 'Lightweight metal frame', 'Hard case and cleaning cloth included'],
    specs: [['Shape', 'Aviator'], ['Lens', 'Gradient blue'], ['Frame', 'Metal'], ['UV protection', 'UV 400'], ['Colour', 'Black'], ['Size', '58 mm'], ['Warranty', '1 year'], ['In the box', 'Hard case, cloth']],
    warranty: '6 months manufacturer warranty',
    returnDays: 10,
  },
  {
    id: 'nike-air-max-1',
    brand: 'Nike',
    name: 'Nike Air Max 1 sneakers',
    category: 'fashion',
    points: 63975,
    days: 3,
    added: 25,
    pop: 86,
    description: 'The shoe that put Air on show. A visible Air unit in the heel, a leather and mesh upper and the waffle outsole that started it all.',
    highlights: ['Visible Max Air cushioning', 'Leather and mesh upper', 'Waffle rubber outsole', 'Padded, low-cut collar'],
    specs: [['Upper', 'Leather and mesh'], ['Sole', 'Rubber'], ['Cushioning', 'Max Air'], ['Style', 'Low top']],
    variants: [sizes(6, 11, [11])],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'puma-softride-enzo',
    brand: 'Puma',
    name: 'Puma Softride Enzo Evo running shoes',
    category: 'fashion',
    points: 17995,
    days: 3,
    added: 70,
    pop: 82,
    description: 'Soft, light and made for every day. SoftRide foam cushions each step, and the knit upper breathes on long walks.',
    highlights: ['SoftRide foam for step-in comfort', 'Breathable knit upper', 'Rubber outsole for grip', 'Pull tab for easy on and off'],
    specs: [['Use', 'Running'], ['Upper', 'Knit'], ['Colour', 'Black'], ['Midsole', 'SoftRide foam'], ['Sole', 'Rubber']],
    variants: [{ id: 'colour', label: 'Colour', options: [{ id: 'black', label: 'Black', swatch: '#1b1b1d', inStock: true, gallery: null }] }, sizes(6, 11)],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'new-balance-997h',
    brand: 'New Balance',
    name: 'New Balance 997H sneakers',
    category: 'fashion',
    points: 49995,
    days: 4,
    added: 15,
    pop: 63,
    description: 'Inspired by the 997 and built for everyday wear: a suede and mesh upper on a cushioned EVA midsole.',
    highlights: ['Suede and mesh upper', 'Lightweight EVA midsole', 'Classic 997 lines', 'Rubber outsole'],
    specs: [['Use', 'Casual'], ['Upper', 'Suede and mesh'], ['Midsole', 'EVA foam'], ['Sole', 'Rubber'], ['Fit', 'Runs half a size large']],
    variants: [sizes(6, 11, [6])],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'levis-leather-bifold-wallet',
    brand: "Levi's",
    name: "Levi's men's leather bifold wallet",
    category: 'fashion',
    points: 6495,
    days: 3,
    added: 130,
    pop: 72,
    description: 'Genuine leather that softens with use. Eight card slots, two note compartments and RFID blocking.',
    highlights: ['Genuine leather', '8 card slots, 2 note sections', 'RFID blocking lining', 'Slim enough for a back pocket'],
    specs: [['Material', 'Leather'], ['Fits', 'Cards and notes'], ['Style', 'Bifold'], ['For', 'Men'], ['Colour', 'Black'], ['Card slots', '8'], ['RFID blocking', 'Yes'], ['Dimensions', '11.5 x 9.5 cm']],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'casio-vintage-a158wa',
    brand: 'Casio',
    name: 'Casio Vintage A158WA digital watch',
    category: 'fashion',
    points: 8475,
    days: 2,
    added: 260,
    pop: 79,
    description: 'The retro digital watch that never went away. Stopwatch, daily alarm and a 7-year battery, on a light steel bracelet.',
    highlights: ['Stopwatch and daily alarm', 'LED backlight', '7-year battery life', 'Water resistant for splashes'],
    specs: [['Case size', '33 mm'], ['Strap', 'Stainless steel'], ['Water resistance', 'Splash resistant'], ['Material', 'Resin'], ['Display', 'Digital'], ['Battery life', '7 years'], ['Backlight', 'LED'], ['Warranty', '2 years']],
    warranty: '2 years Casio India warranty',
    returnDays: 10,
  },
  {
    id: 'kate-spade-round-crossbody',
    brand: 'Kate Spade',
    name: 'Kate Spade New York Traveler canteen crossbody bag',
    category: 'fashion',
    points: 99500,
    days: 4,
    added: 12,
    pop: 55,
    description: 'A playful round silhouette in green and white stripes, with a top handle and a detachable strap to wear it crossbody.',
    highlights: ['Striped jacquard with leather trim', 'Top handle and detachable strap', 'Zip closure, interior slip pocket', 'Dust bag included'],
    specs: [['Material', 'Jacquard'], ['Style', 'Crossbody'], ['Closure', 'Zip'], ['Colour', 'Green'], ['Trim', 'Leather'], ['Strap', 'Detachable'], ['Strap drop', '55 cm'], ['Dimensions', '19 x 19 x 6 cm']],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'coach-sydney-satchel',
    brand: 'Coach',
    name: 'Coach Sydney satchel in signature canvas',
    category: 'fashion',
    points: 160000,
    days: 5,
    added: 80,
    pop: 50,
    description: 'Coach’s signature canvas with leather trim, structured into a roomy dome satchel. Fits a tablet, with a detachable strap.',
    highlights: ['Signature coated canvas with leather trim', 'Fits a 10" tablet', 'Detachable, adjustable strap', 'Dust bag included'],
    specs: [['Material', 'Canvas'], ['Fits', 'Tablet'], ['Style', 'Satchel'], ['Closure', 'Zip'], ['Colour', 'Khaki'], ['Trim', 'Leather'], ['Strap', 'Detachable'], ['Dimensions', '31 x 22 x 13 cm']],
    warranty: null,
    returnDays: 10,
  },
  {
    id: 'puma-essentials-cap',
    brand: 'Puma',
    name: 'Puma Essentials logo cap',
    category: 'fashion',
    points: 4995,
    days: 3,
    added: 35,
    pop: 60,
    description: 'A six-panel cotton cap with a curved peak and an adjustable strap. Easy shade for match days and morning runs.',
    highlights: ['100% cotton twill', 'Curved peak', 'Adjustable back strap', 'One size fits most'],
    specs: [['Material', 'Cotton'], ['Style', 'Curved peak'], ['Colour', 'Black'], ['Closure', 'Adjustable strap'], ['Size', 'One size']],
    warranty: null,
    returnDays: 10,
  },

  /* ---------------- Beauty & wellness ---------------- */
  {
    id: 'vega-pro-clip-cordless-hair-clipper',
    brand: 'Vega',
    name: 'Vega Professional Pro Clip cordless hair clipper',
    category: 'beauty-wellness',
    points: 21995,
    days: 3,
    added: 95,
    pop: 65,
    description: 'A black and gold clipper with a wide steel blade and a lever for fine changes in length. Use it with the cord or without.',
    highlights: ['Up to 4 hours per charge', '45 mm stainless steel blade', 'Lever adjusts from 0.5 to 2.8 mm', 'Works with or without the cord'],
    specs: [['Use', 'Hair'], ['Battery life', '4 hours'], ['Power source', 'Rechargeable'], ['Colour', 'Black'], ['Blade', 'Stainless steel'], ['Blade width', '45 mm'], ['Cutting length', '0.5 to 2.8 mm'], ['In the box', 'Clipper and guide combs']],
    warranty: 'Vega brand warranty',
    returnDays: 7,
  },
  {
    id: 'adidas-vibes-chill-zone-edp',
    brand: 'adidas',
    name: 'adidas Vibes Chill Zone eau de parfum, 100 ml',
    category: 'beauty-wellness',
    points: 11000,
    days: 3,
    added: 22,
    pop: 62,
    description: 'A bright, easy fragrance with citrus at the top, a floral heart and a soft musky base. Made to wear every day.',
    highlights: ['Fresh citrus and floral notes', 'Eau de parfum, lasts 6 to 8 hours', 'Vegan formula', 'Recyclable glass bottle'],
    specs: [['Type', 'Eau de parfum'], ['Pack size', '100 ml'], ['For', 'Unisex'], ['Scent family', 'Citrus'], ['Notes', 'Citrus, jasmine, musk'], ['Vegan', 'Yes'], ['Lasts', '6 to 8 hours']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'loreal-lash-paradise',
    brand: "L'Oréal Paris",
    name: "L'Oréal Paris Lash Paradise volumising mascara",
    category: 'beauty-wellness',
    points: 4745,
    days: 2,
    added: 140,
    pop: 81,
    description: 'Soft, full, feathery lashes without clumps. The wavy brush loads every lash from root to tip.',
    highlights: ['Volume and length without clumps', 'Soft wavy bristle brush', 'Enriched with castor oil', 'Washes off with warm water'],
    specs: [['Shade', 'Blackest black'], ['Shade family', 'Black'], ['Pack size', '6.4 ml'], ['Effect', 'Volumising'], ['Key ingredient', 'Castor oil']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'lakme-9to5-lipstick',
    brand: 'Lakmé',
    name: 'Lakmé 9to5 Primer + Matte lipstick, Crimson Catch',
    category: 'beauty-wellness',
    points: 3250,
    days: 2,
    added: 55,
    pop: 76,
    description: 'Long-wear matte colour with a built-in primer, so it goes on smooth and stays put from the morning meeting to dinner.',
    highlights: ['Built-in primer for a smooth finish', 'Up to 16 hours of wear', 'Matte, non-drying formula', 'Vitamin E'],
    specs: [['Finish', 'Matte'], ['Shade', 'Crimson Catch'], ['Shade family', 'Red'], ['Pack size', '3.6 g'], ['Wear', '16 hours'], ['Built-in primer', 'Yes']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'kama-kumkumadi-oil',
    brand: 'Kama Ayurveda',
    name: 'Kama Ayurveda Kumkumadi facial oil, 30 ml',
    category: 'beauty-wellness',
    points: 47475,
    days: 3,
    added: 100,
    pop: 69,
    description: 'A facial oil with 14 Ayurvedic botanicals.',
    highlights: ['14 Ayurvedic botanicals', 'For the face'],
    specs: [['Pack size', '30 ml'], ['Format', 'Oil'], ['Ingredients', '14 Ayurvedic botanicals']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'jacques-bogart-one-man-show',
    brand: 'Jacques Bogart',
    name: 'Jacques Bogart One Man Show Eau de Toilette 100 ml',
    category: 'beauty-wellness',
    points: 14000,
    days: 3,
    added: 210,
    pop: 67,
    description: 'A warm, woody classic since 1980: bergamot and spices up top, cedar and leather underneath.',
    highlights: ['Woody, spicy and leathery', 'Long-lasting eau de toilette', 'An icon since 1980', 'Gift box'],
    specs: [['Pack size', '100 ml'], ['Type', 'Eau de toilette'], ['Notes', 'Bergamot, cedar, leather'], ['For', 'Men']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'skinn-titan-celeste',
    brand: 'Skinn by Titan',
    name: 'Skinn by Titan Celeste eau de parfum, 100 ml',
    category: 'beauty-wellness',
    points: 14975,
    days: 3,
    added: 65,
    pop: 71,
    description: 'Crafted in France for Titan: a soft floral with pear, freesia and a vanilla-musk dry-down.',
    highlights: ['Made with French perfumers', 'Pear, freesia and vanilla', 'Eau de parfum', 'Gift box'],
    specs: [['Type', 'Eau de parfum'], ['Pack size', '100 ml'], ['For', 'Women'], ['Scent family', 'Floral'], ['Notes', 'Pear, freesia, vanilla, musk'], ['Gift box', 'Yes']],
    warranty: null,
    returnDays: 0,
  },

  /* ---------------- Travel gear ---------------- */
  {
    id: 'mokobara-transit-cabin',
    brand: 'Mokobara',
    name: 'Mokobara The Transit cabin luggage, 54 cm',
    category: 'travel-gear',
    points: 30995,
    days: 3,
    added: 85,
    pop: 89,
    description: 'A polycarbonate cabin case with silent 360° wheels and a TSA lock.',
    highlights: ['54 x 37.5 x 23.5 cm, 3.1 kg', 'Polycarbonate shell, scratch-resistant finish', 'Silent 360° spinner wheels', 'TSA-approved lock'],
    specs: [['Capacity', '40 L'], ['Weight', '3.1 kg'], ['Luggage size', 'Cabin'], ['Shell', 'Polycarbonate'], ['Wheels', 'Spinner'], ['Lock', 'TSA'], ['Colour', 'Black'], ['Dimensions', '54 x 37.5 x 23.5 cm']],
    warranty: '3 years Mokobara warranty',
    returnDays: 10,
  },
  {
    id: 'safari-bravon-check-in-trolley',
    brand: 'Safari',
    name: 'Safari Bravon medium check-in trolley, champagne',
    category: 'travel-gear',
    points: 21600,
    days: 4,
    added: 190,
    pop: 75,
    description: 'Room for a week away in a ribbed hard shell with copper trim. Dual wheels roll easily and the TSA lock is built in.',
    highlights: ['Fits a week of packing', 'Smooth dual wheels', 'Built-in TSA lock', 'Copper zip and wheel trim'],
    specs: [['Luggage size', 'Medium'], ['Shell', 'Hard'], ['Wheels', 'Dual wheels'], ['Lock', 'TSA'], ['Colour', 'Champagne']],
    warranty: 'Safari brand warranty',
    returnDays: 10,
  },
  {
    id: 'mokobara-em-trunk',
    brand: 'Mokobara',
    name: 'Mokobara The Em Trunk luggage, 66 cm',
    category: 'travel-gear',
    points: 64995,
    days: 4,
    badge: { label: 'New', tone: 'new' },
    added: 4,
    pop: 59,
    description: 'A deep trunk shape with a front pocket, and a zip that opens up extra room for the way home. Made for long trips and big shopping.',
    highlights: ['Expands from 85 to 93 litres', 'Deep trunk shape for bulky items', 'Front access pocket', 'Smooth spinner wheels'],
    specs: [['Capacity', '85 L'], ['Wheels', 'Spinner'], ['Colour', 'Green'], ['Height', '66 cm'], ['Expanded capacity', '93 L'], ['Closure', 'Zip'], ['Warranty', '3 years']],
    warranty: '3 years Mokobara warranty',
    returnDays: 10,
  },
  {
    id: 'hidesign-leather-weekender',
    brand: 'Hidesign',
    name: 'Hidesign leather weekender duffle',
    category: 'travel-gear',
    points: 72500,
    days: 5,
    added: 140,
    pop: 57,
    description: 'Vegetable-tanned black leather with a wide zip opening and an outside pocket. It only looks better with every trip.',
    highlights: ['Vegetable-tanned leather', 'Wide zip opening', 'Outside zip pocket', 'Fits two days of clothes'],
    specs: [['Capacity', '36 L'], ['Use', 'Weekends'], ['Material', 'Leather'], ['Colour', 'Black'], ['Dimensions', '50 x 26 x 28 cm'], ['Leather grade', 'Full grain'], ['Closure', 'Zip'], ['Warranty', '1 year']],
    warranty: '1 year Hidesign warranty',
    returnDays: 10,
  },
  {
    id: 'mokobara-daypack',
    brand: 'Mokobara',
    name: 'Mokobara The Backpack, 16 L',
    category: 'travel-gear',
    points: 19995,
    days: 3,
    added: 28,
    pop: 73,
    description: 'A clean, slim backpack for the office and the weekend, in water-resistant nylon with a vegan leather front.',
    highlights: ['Laptop compartment', 'Water-resistant nylon', 'Magnetic back pocket', 'Luggage sleeve for trolleys'],
    specs: [['Capacity', '16 L'], ['Fits', 'Laptop'], ['Use', 'Work'], ['Material', 'Nylon'], ['Colour', 'Black'], ['Bottle pocket', 'Yes'], ['Trolley sleeve', 'Yes'], ['Warranty', '1 year']],
    warranty: '1 year Mokobara warranty',
    returnDays: 10,
  },
  {
    id: 'mokobara-card-sleeve',
    brand: 'Mokobara',
    name: 'Mokobara The Card Sleeve, leather',
    category: 'travel-gear',
    points: 6495,
    days: 3,
    added: 18,
    pop: 54,
    description: 'A slim leather sleeve for six cards and folded notes. Slips into a jacket pocket with your boarding pass.',
    highlights: ['Holds 6 cards and folded notes', 'Full-grain leather', 'RFID blocking', 'Gift box'],
    specs: [['Material', 'Leather'], ['Type', 'Card sleeve'], ['Colour', 'Brown'], ['Card slots', '6'], ['Leather grade', 'Full grain'], ['Dimensions', '10.3 x 7 cm'], ['RFID blocking', 'Yes']],
    warranty: null,
    returnDays: 10,
  },

  /* ---------------- Kids ---------------- */
  {
    id: 'funskool-rubiks-cube',
    brand: 'Funskool',
    name: 'Rubik\'s Cube 3 x 3 by Funskool',
    category: 'kids',
    points: 3495,
    days: 2,
    added: 170,
    pop: 70,
    description: 'The original 3 x 3 puzzle with smooth turning and bright, fade-resistant tiles. For ages 8 and up.',
    highlights: ['The original 3 x 3 puzzle', 'Smooth, fast turning', 'Fade-resistant tiles', 'Ages 8+'],
    specs: [['Ages', '8 years and up'], ['Type', '3 x 3 cube'], ['Size', '5.7 cm'], ['Made by', 'Funskool India']],
    warranty: null,
    returnDays: 7,
  },
  {
    id: 'lego-minifigures-series',
    brand: 'LEGO',
    name: 'LEGO Minifigures Series 25 (one surprise figure)',
    category: 'kids',
    points: 1995,
    days: 3,
    stock: 'out_of_stock',
    added: 10,
    pop: 66,
    description: 'One of 12 collectible minifigures with their own accessories, in a sealed surprise bag.',
    highlights: ['1 of 12 collectible figures', 'Accessories and display plate', 'Sealed surprise bag', 'Ages 5+'],
    specs: [['Ages', '5 years and up'], ['Pieces', '6 to 10 pieces'], ['Theme', 'Minifigures'], ['Figures in series', '12']],
    warranty: null,
    returnDays: 0,
  },
  {
    id: 'hot-wheels-elite-64-mercedes-benz-300-sl',
    brand: 'Hot Wheels',
    name: 'Hot Wheels Elite 64 Mercedes-Benz 300 SL',
    category: 'kids',
    points: 9995,
    days: 3,
    added: 42,
    pop: 64,
    description: 'The gull-wing classic as a 1:64 collector model. The doors lift open, and the bare metal body wears race number 140.',
    highlights: ['1:64 collector scale', 'Gull-wing doors that open', 'Bare metal die-cast body', 'Real Riders wheels'],
    specs: [['Type', 'Model car'], ['Material', 'Die-cast metal'], ['Scale', '1:64'], ['Series', 'Elite 64'], ['Finish', 'Bare metal'], ['Opening doors', 'Yes']],
    warranty: null,
    returnDays: 7,
  },
  {
    id: 'hamleys-plush-bear',
    brand: 'Hamleys',
    name: 'Hamleys cuddly bear soft toy, 40 cm',
    category: 'kids',
    points: 7495,
    days: 3,
    added: 33,
    pop: 56,
    description: 'Super-soft, hand-finished and safe from birth. The kind of bear that gets carried everywhere.',
    highlights: ['Super-soft plush', 'Safe from birth', 'Surface washable', 'Gift-ready'],
    specs: [['Ages', '0 months and up'], ['Type', 'Bear'], ['Material', 'Plush'], ['Height', '40 cm'], ['Care', 'Surface wash']],
    warranty: null,
    returnDays: 7,
  },
];

/** What every product in a category shares. */
const BASE: Record<string, { days: number; warranty: string | null; returnDays: number }> = {
  electronics: { days: 2, warranty: 'Brand warranty, card in the box', returnDays: 7 },
  'home-kitchen': { days: 3, warranty: null, returnDays: 7 },
  fashion: { days: 3, warranty: null, returnDays: 10 },
  'beauty-wellness': { days: 3, warranty: null, returnDays: 7 },
  'travel-gear': { days: 3, warranty: null, returnDays: 10 },
  kids: { days: 3, warranty: null, returnDays: 7 },
  'sports-fitness': { days: 3, warranty: null, returnDays: 7 },
};
const BIG = new Set(['ride-ons', 'outdoor']);

const categoryOf = (sub: string) => Object.keys(SUBS).find((c) => SUBS[c]!.some((x) => x.id === sub))!;

/** Popularity and stock are samples, fixed per product so the demo never changes between visits. */
const WIDER: Def[] = Object.entries(RANGE).flatMap(([sub, rows]) => {
  const category = categoryOf(sub);
  const base = BASE[category]!;
  return rows.map(([id, brand, name, inr, description, facts]): Def => {
    const h = hash(id);
    const place = ORDER[sub]!.indexOf(id);
    return {
      ...base,
      id,
      brand,
      name,
      category,
      sub,
      points: inr * 5,
      gallery: outline(sub, name),
      days: BIG.has(sub) ? 5 : base.days,
      stock: h % 23 === 0 ? 'low' : undefined,
      added: 5 + ((h >>> 6) % 170),
      pop: 92 - place * 2 - (h % 7),
      description,
      highlights: [...facts.slice(0, 4).map(([k, v]) => (/^(yes|included)$/i.test(v) ? k : `${k}: ${v}`))],
      specs: [['Brand', brand], ...facts],
      variants: sub === 'footwear' ? [sizes(6, 11, h % 3 === 0 ? [11] : [])] : undefined,
    };
  });
});

/** The first range keeps its fuller details. Micelo stays because Home links to it. */
const KEPT = new Set([...Object.values(ORDER).flat(), 'micelo-martin-sunglasses-mm1001c5']);

/** Taken off the shelf after the fact check. Kept in the lists above so their photos and sources stay on record. */
const OFF_SHELF = new Set([
  // the photo shows a different or older product from the one sold now
  'decathlon-domyos-yoga-mat-8-mm', 'panasonic-beard-and-hair-trimmer', 'philips-series-9000-electric-shaver', 'philips-lumea-ipl-hair-removal',
  'mattel-pictionary', 'samsonite-c-lite-spinner-55-cm', 'lakme-9to5-lipstick', 'mac-ruby-woo-matte-lipstick',
  'decathlon-oxelo-town-7-adult-scooter', 'giant-escape-3-hybrid-bike', 'chicco-red-bullet-balance-bike', 'ss-wicket-keeping-gloves',
  'disney-elsa-doll', 'disney-mickey-mouse-plush', 'maisto-lamborghini-die-cast-model-1-24', 'play-doh-10-colour-pack',
  'casio-edifice-efr-526-chronograph', 'fossil-grant-chronograph-leather-strap', 'michael-kors-lexington-chronograph', 'corelle-livingware-dinner-set-14-piece',
  // not found on sale in India, or its facts could not be confirmed
  'trtl-travel-pillow', 'nespresso-vertuo-pop-coffee-machine', 'philips-series-3200-lattego-espresso-machine', 'philips-viva-collection-hand-blender',
  'mokobara-daypack', 'mokobara-the-weekender-duffel', 'skybags-brat-backpack', 'fissler-original-profi-steel-stew-pot-20-cm',
  'ikea-fado-table-lamp-white', 'ikea-tertial-work-lamp', 'lego-minifigures-series', 'rimowa-essential-sleeve-cabin-suitcase',
  'nasher-miles-istanbul-hard-sided-set-of-3', 'baybee-electric-ride-on-car', 'globber-primo-foldable-scooter', 'globber-go-up-4-in-1-scooter',
  'radio-flyer-classic-red-wagon', 'radio-flyer-4-in-1-stroll-n-trike', 'razor-a5-lux-scooter', 'smoby-be-move-tricycle',
  'strider-12-sport-balance-bike', 'sg-english-willow-cricket-bat', 'stiga-table-tennis-bat', 'caratlane-diamond-pendant-18-kt-gold',
  'caratlane-butterfly-earrings-18-kt-gold', 'tommy-hilfiger-reversible-leather-belt-black', 'hidesign-leather-passport-holder-black', 'hamleys-remote-control-helicopter',
  'hot-wheels-city-ultimate-garage', 'fisher-price-laugh-and-learn-puppy', 'marvel-spider-man-figure-30-cm',
  // the only photos show another version, or are not clear enough to sell from
  'canon-eos-r10-body', 'nikon-z50-ii-body', 'chanel-bleu-de-chanel-eau-de-parfum-100-ml', 'borosil-vision-glass-set-of-6', 'bombay-shaving-company-shaving-kit',
  // the newer model costs the same or less
  'apple-iphone-16-pro-128-gb', 'google-pixel-9-pro-256-gb', 'samsung-galaxy-watch7-44-mm',
]);

export const PRODUCTS: Def[] = [...FIRST_RANGE.filter((d) => KEPT.has(d.id)).map((d) => ({ ...d, sub: FIRST_RANGE_SUBS[d.id] })), ...WIDER].filter((d) => !OFF_SHELF.has(d.id)).map((d) => checked(d)).map((d) => ({ ...d, gallery: photosOf(d.id, d.name) ?? d.gallery ?? outline(d.sub!, d.name) }));

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
