// deals mock back end — Grab Deals: catalogue, activations, saved deals and purchase tracking.
import { deals, type SearchHit } from '@edge/api';
import { fmtDate, fmtDayMonth, fmtINR, fmtNum, pointsToInr } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { A, dayIn, isoIn, logo, paginate, unsplash } from '../util';
import { cards } from '../shared/account';
import { notify } from '../shared/notifications';

type Cat = deals.DealCategoryId;
type Kind = deals.RewardKind;
type Rewards = deals.DealRewards;

interface Seed {
  id: string;
  brand: string;
  logo: string;
  category: Cat;
  mode: 'online' | 'instore';
  headline: [string, string];
  offer: string;
  short: string;
  photo: string;
  color: string;
  /** [days from today, hour] the deal ends */
  ends: [number, number];
  /** days since the deal went live (for "new") */
  age: number;
  popularity: number;
  badge?: { label: string; tone: 'brand' | 'new' | 'neutral' };
  about: string;
  rewards: Partial<Rewards>;
  def?: Kind;
  minOrder?: number;
  url?: string;
  stores?: { count: number; cities: string[] };
}

const DL = (name: string) => `/EdgeRewards3.0/assets/deals/logos/${name}.png`;
/** Partner wordmarks, trimmed so they read at one height (rendered on a wide white plate). */
const P = (name: string) => `/EdgeRewards3.0/assets/deals/wordmarks/${name}.png`;
const pts5 = (cap: number | null = null) => ({ multiplier: 5, perHundredInr: 20, capPoints: cap });
const METRO = ['Mumbai', 'Delhi NCR', 'Bengaluru', 'Pune', 'Hyderabad', 'Chennai', 'Kolkata'];

const SEEDS: Seed[] = [
  // ---------- online ----------
  { id: 'myntra', brand: 'Myntra', logo: DL('myntra'), category: 'fashion', mode: 'online', headline: ['Flat 7% cashback', ' or 5X EDGE REWARD Points'], offer: '7% cashback or 5X points', short: '7% back or 5X', photo: '1469334031218-e382a71b716b', color: '#FF3F6C', ends: [2, 23], age: 20, popularity: 98, badge: { label: 'Top pick', tone: 'brand' }, about: 'Fashion, beauty and home from 6,000+ brands.', rewards: { cashback: { percent: 7, capInr: 1000 }, points: pts5() }, minOrder: 999, url: 'www.myntra.com' },
  { id: 'flipkart', brand: 'Flipkart', logo: DL('flipkart'), category: 'electronics', mode: 'online', headline: ['5% cashback', ' or 5X EDGE REWARD Points'], offer: '5% cashback or 5X points', short: '5% back or 5X', photo: '1588872657578-7efd1f1555ed', color: '#2874F0', ends: [3, 23], age: 4, popularity: 95, badge: { label: 'Festive sale', tone: 'brand' }, about: 'Phones, laptops, appliances and everything else.', rewards: { cashback: { percent: 5, capInr: 750 }, points: pts5() }, def: 'cashback', minOrder: 500, url: 'www.flipkart.com' },
  { id: 'amazon', brand: 'Amazon', logo: DL('amazon'), category: 'electronics', mode: 'online', headline: ['Up to 60% off', ' + 10% instant discount'], offer: 'Up to 60% off + 10% instant discount', short: 'Up to 60% off', photo: '1550009158-9ebf69173e03', color: '#232F3E', ends: [1, 20], age: 2, popularity: 96, badge: { label: 'Festive sale', tone: 'brand' }, about: 'Great Indian Festival prices on electronics, home and more.', rewards: { discount: { percent: 10, capInr: 1500, code: null } }, minOrder: 5000, url: 'www.amazon.in' },
  { id: 'apple', brand: 'Apple', logo: logo('apple'), category: 'mobiles', mode: 'online', headline: ['5X EDGE REWARD Points', ' on iPhone, iPad and Mac'], offer: '5X points on iPhone, iPad and Mac', short: '5X points', photo: '1579586337278-3befd40fd17a', color: '#1D1D1F', ends: [12, 23], age: 1, popularity: 88, badge: { label: 'New', tone: 'new' }, about: 'The Apple Store online, with Axis Bank cards.', rewards: { points: pts5(20000) }, url: 'www.apple.com/in/shop' },
  { id: 'samsung', brand: 'Samsung', logo: logo('samsung'), category: 'mobiles', mode: 'online', headline: ['Flat 15% off', ' Galaxy phones and tablets'], offer: '15% off Galaxy phones and tablets', short: '15% off', photo: '1738830234395-a351829a1c7b', color: '#1428A0', ends: [6, 23], age: 6, popularity: 84, about: 'Phones, watches and home appliances.', rewards: { discount: { percent: 15, capInr: 10000, code: 'AXIS15' } }, minOrder: 10000, url: 'www.samsung.com/in' },
  { id: 'ajio', brand: 'AJIO', logo: DL('ajio'), category: 'fashion', mode: 'online', headline: ['Flat 8% cashback', ' or 5X EDGE REWARD Points'], offer: '8% cashback or 5X points', short: '8% back or 5X', photo: '1490481651871-ab68de25d43d', color: '#2C3E50', ends: [5, 23], age: 9, popularity: 80, about: 'Trend-led fashion and the AJIO Luxe edit.', rewards: { cashback: { percent: 8, capInr: 800 }, points: pts5() }, def: 'cashback', minOrder: 1499, url: 'www.ajio.com' },
  { id: 'bigbasket', brand: 'bigbasket', logo: logo('bigbasket'), category: 'grocery', mode: 'online', headline: ['10% cashback', ' on your grocery basket'], offer: '10% cashback on groceries', short: '10% back', photo: '1542838132-92c53300491e', color: '#84C225', ends: [9, 23], age: 15, popularity: 76, about: 'Fresh fruit, vegetables and daily essentials.', rewards: { cashback: { percent: 10, capInr: 200 } }, minOrder: 1200, url: 'www.bigbasket.com' },
  { id: 'uber', brand: 'Uber', logo: logo('uber'), category: 'travel', mode: 'online', headline: ['10% cashback', ' or 5X EDGE REWARD Points'], offer: '10% cashback or 5X points on rides', short: '10% back or 5X', photo: '1449965408869-eaa3f722e40d', color: '#000000', ends: [4, 23], age: 11, popularity: 82, about: 'Rides across 100+ Indian cities.', rewards: { cashback: { percent: 10, capInr: 150 }, points: pts5() }, url: 'www.uber.com/in' },
  { id: 'amazon-prime', brand: 'Amazon Prime', logo: DL('amazon-prime'), category: 'gifting', mode: 'online', headline: ['20% cashback', ' or 5X EDGE REWARD Points on gift Prime'], offer: '20% cashback or 5X points on gift Prime', short: '20% back or 5X', photo: '1513885535751-8b9238bd345a', color: '#00A8E1', ends: [20, 23], age: 25, popularity: 70, about: 'Gift a year of Prime: fast delivery, Prime Video and Music.', rewards: { cashback: { percent: 20, capInr: 300 }, points: pts5(2000) }, def: 'cashback', minOrder: 299, url: 'www.amazon.in/prime' },
  { id: 'swiggy', brand: 'Swiggy', logo: logo('swiggy'), category: 'food', mode: 'online', headline: ['Flat 15% off', ' on food delivery'], offer: '15% off food delivery', short: '15% off', photo: '1504674900247-0877df9cc836', color: '#FC8019', ends: [0, 23], age: 3, popularity: 90, about: 'Food from 2 lakh+ restaurants, delivered.', rewards: { discount: { percent: 15, capInr: 120, code: 'AXISEATS' } }, minOrder: 399, url: 'www.swiggy.com' },
  { id: 'zomato', brand: 'Zomato', logo: logo('zomato'), category: 'food', mode: 'online', headline: ['10% cashback', ' or 5X EDGE REWARD Points'], offer: '10% cashback or 5X points', short: '10% back or 5X', photo: '1555939594-58d7cb561ad1', color: '#E23744', ends: [7, 23], age: 13, popularity: 87, about: 'Food delivery and dining out.', rewards: { cashback: { percent: 10, capInr: 150 }, points: pts5() }, def: 'cashback', minOrder: 249, url: 'www.zomato.com' },
  { id: 'bookmyshow', brand: 'BookMyShow', logo: logo('bookmyshow'), category: 'gifting', mode: 'online', headline: ['25% off', ' movie tickets and gift cards'], offer: '25% off movies and gift cards', short: '25% off', photo: '1549465220-1a8b9238cd48', color: '#F84464', ends: [10, 23], age: 8, popularity: 74, about: 'Movies, events and BookMyShow gift cards.', rewards: { discount: { percent: 25, capInr: 250, code: 'AXISBMS' } }, minOrder: 300, url: 'in.bookmyshow.com' },
  { id: 'indigo', brand: 'IndiGo', logo: logo('indigo'), category: 'travel', mode: 'online', headline: ['Up to ₹1,500 off', ' domestic flights'], offer: '12% off flights, up to ₹1,500', short: '12% off', photo: '1436491865332-7a61a109cc05', color: '#001B94', ends: [14, 23], age: 5, popularity: 79, about: "India's largest airline, 2,000+ flights a day.", rewards: { discount: { percent: 12, capInr: 1500, code: 'AXIS6E' } }, minOrder: 3000, url: 'www.goindigo.in' },
  { id: 'akasa-air', brand: 'Akasa Air', logo: logo('akasa-air'), category: 'travel', mode: 'online', headline: ['8% cashback', ' or 5X EDGE REWARD Points'], offer: '8% cashback or 5X points', short: '8% back or 5X', photo: '1530521954074-e64f6810b32d', color: '#FF6D38', ends: [16, 23], age: 1, popularity: 66, badge: { label: 'New', tone: 'new' }, about: 'Fly Akasa Air across India and the Gulf.', rewards: { cashback: { percent: 8, capInr: 1000 }, points: pts5() }, minOrder: 2000, url: 'www.akasaair.com' },
  { id: 'marriott', brand: 'Marriott Bonvoy', logo: logo('marriott'), category: 'travel', mode: 'online', headline: ['Up to 20% off', ' stays in India and abroad'], offer: '20% off stays, up to ₹4,000', short: '20% off', photo: '1566073771259-6a8506099945', color: '#1C1C1C', ends: [25, 23], age: 18, popularity: 72, about: '30+ hotel brands, including JW Marriott and The Ritz-Carlton.', rewards: { discount: { percent: 20, capInr: 4000, code: null } }, minOrder: 8000, url: 'www.marriott.com' },
  { id: 'myntra-beauty', brand: 'Myntra Beauty', logo: DL('myntra'), category: 'beauty', mode: 'online', headline: ['Extra 10% off', ' makeup and skincare'], offer: 'Extra 10% off beauty', short: '10% off', photo: '1596462502278-27bfdc403348', color: '#FF3F6C', ends: [8, 23], age: 7, popularity: 73, about: 'Makeup, skincare and fragrance from 1,500+ brands.', rewards: { discount: { percent: 10, capInr: 500, code: 'AXISGLOW' } }, minOrder: 799, url: 'www.myntra.com/beauty' },
  { id: 'amazon-beauty', brand: 'Amazon Beauty', logo: DL('amazon'), category: 'beauty', mode: 'online', headline: ['5X EDGE REWARD Points', ' on beauty and grooming'], offer: '5X points on beauty and grooming', short: '5X points', photo: '1522335789203-aabd1fc54bc9', color: '#232F3E', ends: [13, 23], age: 12, popularity: 64, about: 'Luxury and everyday beauty, delivered fast.', rewards: { points: pts5(5000) }, url: 'www.amazon.in/beauty' },
  { id: 'swiggy-instamart', brand: 'Swiggy Instamart', logo: logo('swiggy'), category: 'grocery', mode: 'online', headline: ['10% cashback', ' on Instamart orders'], offer: '10% cashback on Instamart', short: '10% back', photo: '1608686207856-001b95cf60ca', color: '#FC8019', ends: [3, 21], age: 10, popularity: 77, about: 'Groceries and essentials in minutes.', rewards: { cashback: { percent: 10, capInr: 100 } }, minOrder: 499, url: 'www.swiggy.com/instamart' },
  // ---------- in-store ----------
  { id: 'croma', brand: 'Croma', logo: DL('croma'), category: 'electronics', mode: 'instore', headline: ['10% instant discount', ' on electronics and appliances'], offer: '10% off in store, up to ₹3,000', short: '10% off', photo: '1498049794561-7780e7231661', color: '#0B1B2B', ends: [11, 23], age: 14, popularity: 85, about: 'Part of the Tata group, with 550+ stores across India.', rewards: { discount: { percent: 10, capInr: 3000, code: null } }, minOrder: 5000, stores: { count: 550, cities: METRO } },
  { id: 'puma', brand: 'PUMA', logo: P('puma'), category: 'fashion', mode: 'instore', headline: ['Flat 15% off', ' on sneakers and sportswear'], offer: '15% off in store', short: '15% off', photo: '1600185365483-26d7a4cc7519', color: '#111111', ends: [6, 23], age: 16, popularity: 78, about: 'The full range at 120+ PUMA stores.', rewards: { discount: { percent: 15, capInr: 1500, code: null } }, minOrder: 2999, stores: { count: 120, cities: METRO } },
  { id: 'dominos', brand: "Domino's", logo: P('dominos'), category: 'food', mode: 'instore', headline: ['Flat 20% off', ' on pizzas, sides and desserts'], offer: '20% off dine-in and takeaway', short: '20% off', photo: '1565299624946-b28f40a0ae38', color: '#006491', ends: [5, 23], age: 6, popularity: 83, about: 'Dine in or take away at 1,800+ outlets.', rewards: { discount: { percent: 20, capInr: 200, code: null } }, minOrder: 400, stores: { count: 1800, cities: METRO } },
  { id: 'starbucks', brand: 'Starbucks', logo: logo('starbucks'), category: 'food', mode: 'instore', headline: ['5X EDGE REWARD Points', ' on every store visit'], offer: '5X points on every visit', short: '5X points', photo: '1509042239860-f550ce710b93', color: '#00704A', ends: [18, 23], age: 4, popularity: 81, about: 'Coffee, food and merchandise at 400+ stores.', rewards: { points: pts5(1000) }, stores: { count: 400, cities: METRO } },
  { id: 'barista', brand: 'Barista', logo: P('barista'), category: 'food', mode: 'instore', headline: ['Flat 10% off', ' your coffee run'], offer: '10% off at Barista', short: '10% off', photo: '1495474472287-4d71bcdd2085', color: '#F05A28', ends: [9, 23], age: 22, popularity: 58, about: 'Coffee and snacks at 200+ cafés.', rewards: { discount: { percent: 10, capInr: 150, code: null } }, stores: { count: 200, cities: METRO } },
  { id: 'absolute-barbecues', brand: "AB's Absolute Barbecues", logo: P('absolute_barbecues'), category: 'food', mode: 'instore', headline: ['Flat 15% off', ' the buffet'], offer: '15% off the buffet', short: '15% off', photo: '1544025162-d76694265947', color: '#8B1A1A', ends: [15, 23], age: 19, popularity: 62, about: 'Grill-at-table buffets in 50+ restaurants.', rewards: { discount: { percent: 15, capInr: 600, code: null } }, stores: { count: 50, cities: METRO } },
  { id: 'celio', brand: 'celio*', logo: P('celio'), category: 'fashion', mode: 'instore', headline: ['Flat 10% off', ' on menswear'], offer: '10% off in store', short: '10% off', photo: '1445205170230-053b83016050', color: '#E30613', ends: [21, 23], age: 30, popularity: 55, about: 'French casual style at 60+ stores.', rewards: { discount: { percent: 10, capInr: 1000, code: null } }, stores: { count: 60, cities: METRO } },
  { id: 'marks-and-spencer', brand: 'Marks & Spencer', logo: P('marks_and_spencer'), category: 'fashion', mode: 'instore', headline: ['5X EDGE REWARD Points', ' on clothing and home'], offer: '5X points in store', short: '5X points', photo: '1441986300917-64674bd600d8', color: '#1A1A1A', ends: [17, 23], age: 12, popularity: 68, about: 'British style at 90+ stores across India.', rewards: { points: pts5(4000) }, stores: { count: 90, cities: METRO } },
  { id: 'spykar', brand: 'Spykar', logo: P('spykar'), category: 'fashion', mode: 'instore', headline: ['Flat 20% off', ' on denim and casualwear'], offer: '20% off denim', short: '20% off', photo: '1512436991641-6745cdb1723f', color: '#C8102E', ends: [8, 23], age: 26, popularity: 52, about: 'Indian denim label with 200+ stores.', rewards: { discount: { percent: 20, capInr: 1000, code: null } }, stores: { count: 200, cities: METRO } },
  { id: 'himalaya', brand: 'Himalaya', logo: P('himalaya'), category: 'beauty', mode: 'instore', headline: ['Flat 15% off', ' on wellness and skincare'], offer: '15% off wellness and skincare', short: '15% off', photo: '1571781926291-c477ebfd024b', color: '#006A4E', ends: [12, 23], age: 17, popularity: 60, about: 'Herbal care since 1930, at 300+ stores.', rewards: { discount: { percent: 15, capInr: 500, code: null } }, stores: { count: 300, cities: METRO } },
  { id: 'myg', brand: 'myG', logo: P('myg'), category: 'mobiles', mode: 'instore', headline: ['Up to ₹5,000 off', ' on smartphones'], offer: 'Up to ₹5,000 off phones', short: '₹5,000 off', photo: '1511707171634-5f897ff02aa9', color: '#F26722', ends: [10, 23], age: 9, popularity: 57, about: 'Phones and gadgets at 120+ stores in South India.', rewards: { discount: { percent: 7.5, capInr: 5000, code: null } }, minOrder: 15000, stores: { count: 120, cities: ['Kochi', 'Kozhikode', 'Thiruvananthapuram', 'Bengaluru', 'Coimbatore'] } },
  { id: 'pai-international', brand: 'Pai International', logo: P('pai_international'), category: 'electronics', mode: 'instore', headline: ['Up to ₹3,000 off', ' TVs and appliances'], offer: 'Up to ₹3,000 off appliances', short: '₹3,000 off', photo: '1505740420928-5e560c06d30e', color: '#F7941D', ends: [19, 23], age: 21, popularity: 54, about: 'Electronics and furniture at 200+ stores in Karnataka.', rewards: { discount: { percent: 8, capInr: 3000, code: null } }, minOrder: 10000, stores: { count: 200, cities: ['Bengaluru', 'Mysuru', 'Mangaluru', 'Hubballi'] } },
  { id: 'joyalukkas', brand: 'Joyalukkas', logo: DL('joyalukkas'), category: 'gifting', mode: 'instore', headline: ['5X EDGE REWARD Points', ' on gold and diamond jewellery'], offer: '5X points on jewellery', short: '5X points', photo: '1599643478518-a784e5dc4c8f', color: '#B4001E', ends: [24, 23], age: 5, popularity: 67, about: 'Gold, diamond and silver jewellery at 160+ showrooms.', rewards: { points: pts5(10000) }, stores: { count: 160, cities: METRO } },
  { id: 'kalyan-jewellers', brand: 'Kalyan Jewellers', logo: P('kalyan_jewellers'), category: 'gifting', mode: 'instore', headline: ['Flat 5% off', ' diamond jewellery'], offer: '5% off diamond jewellery', short: '5% off', photo: '1515562141207-7a88fb7ce338', color: '#7A1F2B', ends: [22, 23], age: 28, popularity: 59, about: 'Jewellery for every occasion at 250+ showrooms.', rewards: { discount: { percent: 5, capInr: 10000, code: null } }, minOrder: 25000, stores: { count: 250, cities: METRO } },
  { id: 'natures-basket', brand: "Nature's Basket", logo: P('natures_basket'), category: 'grocery', mode: 'instore', headline: ['Flat 10% off', ' on gourmet groceries'], offer: '10% off gourmet groceries', short: '10% off', photo: '1488459716781-31db52582fe9', color: '#14233C', ends: [7, 23], age: 11, popularity: 56, about: 'Fresh food and imported brands at 40+ stores.', rewards: { discount: { percent: 10, capInr: 500, code: null } }, minOrder: 1500, stores: { count: 40, cities: ['Mumbai', 'Pune', 'Bengaluru', 'Kolkata'] } },
  { id: 'mokobara', brand: 'Mokobara', logo: P('mokobara'), category: 'travel', mode: 'instore', headline: ['Flat 12% off', ' luggage for every trip'], offer: '12% off luggage', short: '12% off', photo: '1581553680321-4fffae59fccd', color: '#1A1A1A', ends: [13, 23], age: 3, popularity: 65, badge: { label: 'New', tone: 'new' }, about: 'Cabin and check-in luggage at 30+ stores.', rewards: { discount: { percent: 12, capInr: 2000, code: null } }, minOrder: 4000, stores: { count: 30, cities: ['Mumbai', 'Delhi NCR', 'Bengaluru', 'Hyderabad'] } },
];

const CATEGORIES: { id: Cat; title: string; blurb: string; icon: string }[] = [
  { id: 'fashion', title: 'Fashion', blurb: 'Clothes, shoes and accessories online and in store.', icon: 'shirt' },
  { id: 'electronics', title: 'Electronics', blurb: 'Laptops, TVs, audio and appliances.', icon: 'laptop' },
  { id: 'beauty', title: 'Beauty & wellness', blurb: 'Makeup, skincare and wellness.', icon: 'sparkles' },
  { id: 'mobiles', title: 'Mobiles', blurb: 'Phones, tablets and wearables.', icon: 'smartphone' },
  { id: 'travel', title: 'Travel', blurb: 'Flights, stays, rides and luggage.', icon: 'plane' },
  { id: 'gifting', title: 'Gifting', blurb: 'Jewellery, memberships and gift cards.', icon: 'gift' },
  { id: 'food', title: 'Food & dining', blurb: 'Delivery, cafés and restaurants.', icon: 'utensils' },
  { id: 'grocery', title: 'Grocery', blurb: 'Daily essentials, delivered fast.', icon: 'basket' },
];

const BRAND_ROW = ['flipkart', 'myntra', 'amazon', 'apple', 'ajio', 'samsung', 'bigbasket', 'uber', 'amazon-prime', 'swiggy'];

// ---------- state ----------
interface ActivationRec {
  id: string;
  trackingId: string;
  dealId: string;
  reward: Kind;
  activatedAt: string;
  validUntil: string;
}
interface TrackRec {
  id: string;
  dealId: string;
  trackingId: string;
  orderRef: string;
  amountInr: number;
  reward: 'cashback' | 'points';
  purchasedAt: string;
  /** when each stage was reached (null = not yet) */
  at: { tracked: string; pending: string | null; confirmed: string | null; credited: string | null };
  expectedBy: string | null;
}

const savedSlice = slice<string[]>('deals.saved', () => ['myntra', 'apple', 'swiggy']);
const activationsSlice = slice<ActivationRec[]>('deals.activations', () => []);
const trackedSlice = slice<TrackRec[]>('deals.tracked', () => [
  { id: 'trk_AJ1', dealId: 'ajio', trackingId: 'GD-AJ7Q2M', orderRef: 'FN4471230918', amountInr: 2899, reward: 'cashback', purchasedAt: isoIn(-2, 19, 20), at: { tracked: isoIn(-2, 21, 2), pending: null, confirmed: null, credited: null }, expectedBy: dayIn(62) },
  { id: 'trk_UB1', dealId: 'uber', trackingId: 'GD-UB3K8P', orderRef: 'UBR-9X2KQ71', amountInr: 640, reward: 'points', purchasedAt: isoIn(-9, 9, 40), at: { tracked: isoIn(-9, 11, 5), pending: isoIn(-8, 10, 0), confirmed: null, credited: null }, expectedBy: dayIn(36) },
  { id: 'trk_FK1', dealId: 'flipkart', trackingId: 'GD-FK5N1R', orderRef: 'OD432887105520', amountInr: 18999, reward: 'cashback', purchasedAt: isoIn(-24, 22, 15), at: { tracked: isoIn(-23, 9, 30), pending: isoIn(-22, 10, 0), confirmed: isoIn(-2, 16, 45), credited: null }, expectedBy: dayIn(12) },
  { id: 'trk_MYN1', dealId: 'myntra', trackingId: 'GD-MY4T6W', orderRef: 'MYN-41180923', amountInr: 4600, reward: 'points', purchasedAt: isoIn(-52, 20, 14), at: { tracked: isoIn(-52, 22, 40), pending: isoIn(-51, 10, 0), confirmed: isoIn(-21, 12, 30), credited: isoIn(-6, 13, 5) }, expectedBy: null },
  { id: 'trk_BB1', dealId: 'bigbasket', trackingId: 'GD-BB2H9C', orderRef: 'BB-77120548', amountInr: 2140, reward: 'cashback', purchasedAt: isoIn(-70, 8, 50), at: { tracked: isoIn(-70, 10, 15), pending: isoIn(-69, 10, 0), confirmed: isoIn(-40, 11, 0), credited: isoIn(-18, 9, 0) }, expectedBy: null },
]);

// ---------- helpers ----------
const byId = (id: string) => SEEDS.find((s) => s.id === id);
const getSeed = (id: string) => byId(id) ?? fail(404, 'not_found', 'We could not find that deal. It may have ended.');
const endsAt = (s: Seed) => isoIn(s.ends[0], s.ends[1], 59);
const rewardsOf = (s: Seed): Rewards => ({ cashback: s.rewards.cashback ?? null, points: s.rewards.points ?? null, discount: s.rewards.discount ?? null });
const defaultReward = (s: Seed): Kind => s.def ?? (s.rewards.points && !s.rewards.cashback ? 'points' : s.rewards.cashback ? 'cashback' : s.rewards.discount ? 'discount' : 'points');

/** Reward value as a % of spend, for "best" sort. Points are valued at ₹0.20. */
function valuePct(s: Seed) {
  const r = rewardsOf(s);
  return Math.max(r.cashback?.percent ?? 0, r.points ? pointsToInr(r.points.perHundredInr) : 0, r.discount?.percent ?? 0);
}

function earnFor(s: Seed, reward: Kind, amountInr: number) {
  const r = rewardsOf(s);
  if (reward === 'points' && r.points) {
    const p = Math.floor((amountInr / 100) * r.points.perHundredInr);
    return { inr: 0, points: r.points.capPoints ? Math.min(p, r.points.capPoints) : p };
  }
  if (reward === 'cashback' && r.cashback) return { inr: Math.round(Math.min((amountInr * r.cashback.percent) / 100, r.cashback.capInr)), points: 0 };
  if (reward === 'discount' && r.discount) return { inr: Math.round(Math.min((amountInr * r.discount.percent) / 100, r.discount.capInr ?? Infinity)), points: 0 };
  return { inr: 0, points: 0 };
}

const rewardLabel = (s: Seed, k: Kind) => {
  const r = rewardsOf(s);
  if (k === 'points') return `${r.points?.multiplier ?? 5}X EDGE REWARD Points`;
  if (k === 'cashback') return `${r.cashback?.percent}% cashback`;
  return r.discount?.capInr ? `${r.discount.percent}% off, up to ${fmtINR(r.discount.capInr)}` : `${r.discount?.percent}% instant discount`;
};

function toCard(s: Seed): deals.DealCard {
  return {
    id: s.id,
    brand: { id: s.id, name: s.brand, logo: s.logo },
    category: s.category,
    mode: s.mode,
    headline: { accent: s.headline[0], rest: s.headline[1] },
    offer: s.offer,
    shortOffer: s.short,
    image: unsplash(s.photo, 1200),
    brandColor: s.color,
    endsAt: endsAt(s),
    badge: s.badge ?? null,
    saved: savedSlice.get().includes(s.id),
    href: `/deals/${s.id}`,
  };
}

function liveActivation(dealId: string) {
  const now = Date.now();
  return activationsSlice
    .get()
    .filter((a) => a.dealId === dealId && new Date(a.validUntil).getTime() > now)
    .sort((a, b) => b.activatedAt.localeCompare(a.activatedAt))[0];
}

function toActivation(a: ActivationRec): deals.Activation {
  const s = getSeed(a.dealId);
  const card = cards[0]!;
  return {
    id: a.id,
    trackingId: a.trackingId,
    deal: toCard(s),
    reward: a.reward,
    rewardLabel: rewardLabel(s, a.reward),
    code: a.reward === 'discount' ? (rewardsOf(s).discount?.code ?? null) : null,
    partnerUrl: s.url ?? `${s.brand} stores`,
    card: { name: card.name, last4: card.last4 },
    activatedAt: a.activatedAt,
    validUntil: a.validUntil,
  };
}

function steps(s: Seed): { title: string; body: string }[] {
  const r = rewardsOf(s);
  if (s.mode === 'instore')
    return [
      { title: 'Activate the offer', body: 'It stays live on your Axis Bank cards until it ends.' },
      { title: `Visit any ${s.brand} store`, body: `${fmtNum(s.stores?.count ?? 0)}+ stores. No coupon needed at billing.` },
      { title: 'Pay with your Axis Bank card', body: r.points ? 'Points are added within 30 days of your purchase.' : 'The discount is applied instantly at the counter.' },
    ];
  if (!r.cashback && !r.points && r.discount)
    return [
      { title: 'Activate to get the offer', body: r.discount.code ? `You get the code ${r.discount.code} on the next screen.` : 'The discount is applied for your Axis Bank cards.' },
      { title: `Shop on ${s.brand}`, body: r.discount.code ? `Apply ${r.discount.code} at checkout before you pay.` : 'Prices already show the discount at checkout.' },
      { title: 'Pay with your Axis Bank card', body: 'The discount needs an Axis Bank Credit or Debit Card.' },
    ];
  return [
    { title: 'Activate the deal', body: r.cashback && r.points ? 'Pick cashback or 5X points, then tap Activate & shop.' : 'Tap Activate & shop to start tracking.' },
    { title: `Shop on ${s.brand}`, body: 'Within 24 hours, with your Axis card.' },
    { title: 'Get your reward', body: 'Tracked in 72 hours, credited after the return window.' },
  ];
}

function terms(s: Seed) {
  const r = rewardsOf(s);
  const caps = [
    r.cashback && `Cashback is capped at ${fmtINR(r.cashback.capInr)} per card per month.`,
    r.points?.capPoints && `Points are capped at ${fmtNum(r.points.capPoints)} per card per month.`,
    r.discount?.capInr && `The discount is capped at ${fmtINR(r.discount.capInr)} per transaction.`,
  ].filter(Boolean);
  const limit = r.cashback ? `${fmtINR(r.cashback.capInr)} a month` : r.points?.capPoints ? `${fmtNum(r.points.capPoints)} pts a month` : r.discount?.capInr ? `Up to ${fmtINR(r.discount.capInr)} off` : s.minOrder ? `Min order ${fmtINR(s.minOrder)}` : 'No limit';
  return [
    { title: 'Offer period', summary: `Till ${fmtDayMonth(endsAt(s))}`, body: `Valid till ${fmtDate(endsAt(s))}, 11:59 pm, or while the offer lasts.` },
    { title: 'Eligible cards', summary: 'All Axis cards', body: 'All Axis Bank Credit and Debit Cards issued in India. Corporate and prepaid cards are not eligible.' },
    { title: 'Reward limits', summary: limit, body: [...caps, s.minOrder ? `Minimum order value ${fmtINR(s.minOrder)}.` : 'No minimum order value.'].join(' ') },
    ...(s.mode === 'online'
      ? [{ title: 'Returns', summary: 'Reward adjusts', body: 'Cancelled or returned orders are not eligible. If you return part of an order, the reward is reduced to match.' }]
      : [{ title: 'At the store', summary: 'No coupon needed', body: 'Show the offer only if asked. Not valid with other bank offers or on gift cards.' }]),
    { title: 'Other terms', summary: null, body: 'Axis Bank may change or end the offer at any time. Rewards are given by Axis Bank, not by the partner. Disputes: raise a request in Help within 30 days.' },
  ];
}

function toDeal(s: Seed): deals.Deal {
  const r = rewardsOf(s);
  const act = liveActivation(s.id);
  // Same category only (the UI links "All <category>"); top up from elsewhere only when the category has fewer than 3.
  const same = SEEDS.filter((x) => x.id !== s.id && x.category === s.category).slice(0, 4);
  const similar = same.length >= 3 ? same : same.concat(SEEDS.filter((x) => x.id !== s.id && x.category !== s.category && x.mode === s.mode)).slice(0, 4);
  return {
    ...toCard(s),
    about: s.about,
    rewards: r,
    defaultReward: defaultReward(s),
    validOn: 'Axis Credit & Debit cards',
    minOrderInr: s.minOrder ?? 0,
    partnerUrl: s.url ?? `${s.brand} stores`,
    credit: {
      cashback: r.cashback ? 'Credited to your card in 60–90 days' : null,
      points: r.points ? (s.mode === 'instore' ? 'Added to EDGE REWARDS within 30 days' : 'Added to EDGE REWARDS in about 45 days') : null,
    },
    steps: steps(s),
    terms: terms(s),
    stores: s.stores ?? null,
    activation: act ? toActivation(act) : null,
    similar: similar.map(toCard),
  };
}

const STAGES: deals.TrackStage[] = ['tracked', 'pending', 'confirmed', 'credited'];
// Green = done only; the stage icons tell the in-progress stages apart.
const STATUS: Record<deals.TrackStage, { label: string; tone: 'success' | 'brand' | 'neutral' }> = {
  tracked: { label: 'Tracked', tone: 'neutral' },
  pending: { label: 'Pending', tone: 'neutral' },
  confirmed: { label: 'Confirmed', tone: 'brand' },
  credited: { label: 'Credited', tone: 'success' },
};

function toTracked(t: TrackRec): deals.TrackedPurchase {
  const s = getSeed(t.dealId);
  const earn = earnFor(s, t.reward, t.amountInr);
  const stage = [...STAGES].reverse().find((k) => t.at[k]) ?? 'tracked';
  const what = t.reward === 'points' ? `${fmtNum(earn.points)} EDGE REWARD Points` : `${fmtINR(earn.inr)} cashback`;
  const notes: Record<deals.TrackStage, string> = {
    tracked: `We saw your ${s.brand} order ${t.orderRef}`,
    pending: 'Waiting for the return window to close',
    confirmed: `${s.brand} confirmed the order`,
    credited: t.reward === 'points' ? `${fmtNum(earn.points)} points added to your balance` : `${what} credited to your card •••• ${cards[0]!.last4}`,
  };
  return {
    id: t.id,
    dealId: t.dealId,
    brand: { id: s.id, name: s.brand, logo: s.logo },
    trackingId: t.trackingId,
    orderRef: t.orderRef,
    amountInr: t.amountInr,
    reward: t.reward,
    earn,
    stage,
    status: { code: stage, ...STATUS[stage] },
    steps: STAGES.map((k) => ({ stage: k, label: STATUS[k].label, at: t.at[k], note: notes[k] })),
    purchasedAt: t.purchasedAt,
    expectedBy: stage === 'credited' ? null : t.expectedBy,
  };
}

function trackerData() {
  const items = trackedSlice
    .get()
    .map(toTracked)
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
  const open = items.filter((i) => i.stage !== 'credited');
  const done = items.filter((i) => i.stage === 'credited');
  const sum = (l: deals.TrackedPurchase[]) => l.reduce((a, i) => ({ inr: a.inr + i.earn.inr, points: a.points + i.earn.points }), { inr: 0, points: 0 });
  return { summary: { pending: sum(open), credited: sum(done), inProgress: open.length }, items };
}

const ORDER_PREFIX: Record<string, string> = { myntra: 'MYN-', flipkart: 'OD', ajio: 'FN', uber: 'UBR-', zomato: 'ZOM-', 'akasa-air': 'QP-', 'amazon-prime': 'PRM-', 'swiggy-instamart': 'IM-', bigbasket: 'BB-' };

// ---------- handlers ----------
handle(deals.getHome, () => {
  const t = trackerData();
  const online = SEEDS.filter((s) => s.mode === 'online');
  const top = [...online].sort((a, b) => b.popularity - a.popularity).slice(0, 9);
  const instore = SEEDS.filter((s) => s.mode === 'instore').sort((a, b) => b.popularity - a.popularity).slice(0, 8);
  const mk = (id: string) => getSeed(id);
  return {
    promos: [
      { id: 'gd-myntra', eyebrow: 'Myntra · Fashion', headline: { accent: 'Flat 7% cashback', rest: ' or 5X EDGE REWARD Points' }, body: 'With Axis Bank Credit & Debit Cards. This weekend only.', image: unsplash('1483985988355-763728e1935b', 1600), logo: mk('myntra').logo, brand: 'Myntra', href: '/deals/myntra', cta: 'Shop now', endsAt: endsAt(mk('myntra')) },
      { id: 'gd-flipkart', eyebrow: 'Flipkart · Festive sale', headline: { accent: '5% cashback', rest: ' or 5X EDGE REWARD Points' }, body: 'Phones, laptops and appliances. Up to ₹750 cashback a month.', image: unsplash('1505740420928-5e560c06d30e', 1600), logo: mk('flipkart').logo, brand: 'Flipkart', href: '/deals/flipkart', cta: 'Shop now', endsAt: endsAt(mk('flipkart')) },
      { id: 'gd-apple', eyebrow: 'Apple · New', headline: { accent: '5X EDGE REWARD Points', rest: ' on the new iPhone' }, body: 'Up to 20,000 points on iPhone, iPad and Mac at the Apple Store online.', image: unsplash('1592899677977-9c10ca588bbd', 1600), logo: mk('apple').logo, brand: 'Apple', href: '/deals/apple', cta: 'Shop now', endsAt: null },
      { id: 'gd-travel', eyebrow: 'Travel · Long weekend', headline: { accent: 'Up to 20% off', rest: ' stays and flights' }, body: 'Marriott Bonvoy, IndiGo and Akasa Air deals for your next getaway.', image: unsplash('1566073771259-6a8506099945', 1600), logo: mk('marriott').logo, brand: 'Marriott Bonvoy', href: '/deals/c/travel', cta: 'See travel deals', endsAt: null },
    ],
    categories: CATEGORIES.map((c) => ({ ...c, count: SEEDS.filter((s) => s.category === c.id).length })),
    brands: BRAND_ROW.map((id) => {
      const s = mk(id);
      return { id, name: s.brand, logo: s.logo, offer: s.short, href: `/deals/${id}` };
    }),
    top: top.map(toCard),
    instore: instore.map(toCard),
    savedCount: savedSlice.get().filter((id) => byId(id)).length,
    tracker: { inProgress: t.summary.inProgress, pendingInr: t.summary.pending.inr, pendingPoints: t.summary.pending.points },
  };
});

handle(deals.listDeals, ({ query }) => {
  let items = [...SEEDS];
  if (query.category) items = items.filter((s) => s.category === query.category);
  if (query.mode) items = items.filter((s) => s.mode === query.mode);
  if (query.q) {
    const q = query.q.toLowerCase().trim();
    items = items.filter((s) => `${s.brand} ${s.offer} ${s.category} ${s.about}`.toLowerCase().includes(q));
  }
  if (query.sort === 'ending') items.sort((a, b) => endsAt(a).localeCompare(endsAt(b)));
  else if (query.sort === 'new') items.sort((a, b) => a.age - b.age);
  else items.sort((a, b) => valuePct(b) - valuePct(a) || b.popularity - a.popularity);
  const c = query.category ? CATEGORIES.find((x) => x.id === query.category) : undefined;
  return {
    ...paginate(items.map(toCard), query.cursor, query.limit),
    category: c ? { ...c, count: SEEDS.filter((s) => s.category === c.id).length } : null,
  };
});

handle(deals.getDeal, ({ params }) => toDeal(getSeed(params.id)));

handle(deals.activate, ({ params, body }) => {
  const s = getSeed(params.id);
  const r = rewardsOf(s);
  if (!r[body.reward]) fail(422, 'reward_unavailable', `${s.brand} does not offer that reward.`);
  if (new Date(endsAt(s)).getTime() < Date.now()) fail(410, 'deal_ended', 'This deal has ended.');
  const rec: ActivationRec = {
    id: newId('act'),
    trackingId: `GD-${newRef(6)}`,
    dealId: s.id,
    reward: body.reward,
    activatedAt: nowIso(),
    validUntil: new Date(Date.now() + 24 * 3600_000).toISOString(),
  };
  activationsSlice.update((l) => {
    l.unshift(rec);
    if (l.length > 30) l.length = 30;
  });
  return toActivation(rec);
});

handle(deals.getActivation, ({ params }) => {
  const a = activationsSlice.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'This activation has expired. Activate the deal again.');
  return toActivation(a);
});

handle(deals.simulatePurchase, ({ params, body }) => {
  const a = activationsSlice.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'This activation has expired.');
  const s = getSeed(a.dealId);
  if (a.reward === 'discount') fail(422, 'reward_unavailable', 'Discounts are applied at checkout, so there is nothing to track.');
  const rec: TrackRec = {
    id: newId('trk'),
    dealId: s.id,
    trackingId: a.trackingId,
    orderRef: `${ORDER_PREFIX[s.id] ?? 'ORD-'}${Math.floor(10_000_000 + Math.random() * 89_999_999)}`,
    amountInr: body.amountInr,
    reward: a.reward,
    purchasedAt: nowIso(),
    at: { tracked: nowIso(), pending: null, confirmed: null, credited: null },
    expectedBy: dayIn(a.reward === 'points' ? 45 : 75),
  };
  trackedSlice.update((l) => {
    l.unshift(rec);
  });
  const out = toTracked(rec);
  const what = a.reward === 'points' ? `${fmtNum(out.earn.points)} EDGE REWARD Points` : `${fmtINR(out.earn.inr)} cashback`;
  notify({ kind: 'offer', title: `${s.brand} purchase tracked`, body: `${fmtINR(body.amountInr)} order · ${what} on the way.`, href: `/deals/tracker?new=${rec.id}`, image: s.logo });
  return out;
});

handle(deals.listSaved, () =>
  savedSlice
    .get()
    .map(byId)
    .filter((s): s is Seed => !!s)
    .map(toCard)
    .sort((a, b) => a.endsAt.localeCompare(b.endsAt)),
);

handle(deals.save, ({ params }) => {
  getSeed(params.id);
  savedSlice.update((l) => {
    if (!l.includes(params.id)) l.unshift(params.id);
  });
  return { ok: true as const };
});

handle(deals.unsave, ({ params }) => {
  savedSlice.update((l) => {
    const i = l.indexOf(params.id);
    if (i >= 0) l.splice(i, 1);
  });
  return { ok: true as const };
});

handle(deals.tracker, trackerData);

// ---------- search ----------
provide('search.deals', (q: string): SearchHit[] => {
  const needle = q.toLowerCase().trim();
  if (!needle) return [];
  const cat = CATEGORIES.filter((c) => c.title.toLowerCase().includes(needle) || c.id.includes(needle));
  const hits: SearchHit[] = SEEDS.filter((s) => `${s.brand} ${s.offer} ${s.category}`.toLowerCase().includes(needle))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 8)
    .map((s) => ({ id: `deal-${s.id}`, type: 'deal', title: s.brand, subtitle: `${s.offer}${s.mode === 'instore' ? ' · In store' : ''}`, image: s.logo, href: `/deals/${s.id}`, price: null }));
  return [
    ...hits,
    ...cat.map((c) => ({ id: `deals-cat-${c.id}`, type: 'page' as const, title: `${c.title} deals`, subtitle: `Grab Deals · ${SEEDS.filter((s) => s.category === c.id).length} offers`, image: null, href: `/deals/c/${c.id}`, price: null })),
  ];
});
