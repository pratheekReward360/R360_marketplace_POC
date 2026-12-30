import { unsplash } from '../../util';

/** Reference data for the flights mock: airports, airlines, schedules on the demo route. */

export interface AirportRow {
  code: string;
  city: string;
  name: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  /** UTC offset of local time */
  tz: string;
  image: string;
  /** Terminal by airline code; `*` = default */
  terminals?: Record<string, string>;
}

const img = (id: string) => unsplash(id, 1200);

export const AIRPORTS: AirportRow[] = [
  { code: 'BOM', city: 'Mumbai', name: 'Chhatrapati Shivaji Maharaj Intl', country: 'India', countryCode: 'IN', lat: 19.09, lng: 72.87, tz: '+05:30', image: img('1570168007204-dfb528c6958f'), terminals: { '6E': 'T1', QP: 'T1', AI: 'T2', IX: 'T2', '*': 'T2' } },
  { code: 'DEL', city: 'New Delhi', name: 'Indira Gandhi Intl', country: 'India', countryCode: 'IN', lat: 28.56, lng: 77.1, tz: '+05:30', image: img('1587474260584-136574528ed5'), terminals: { '6E': 'T1', QP: 'T1', AI: 'T3', IX: 'T3', '*': 'T3' } },
  { code: 'BLR', city: 'Bengaluru', name: 'Kempegowda Intl', country: 'India', countryCode: 'IN', lat: 13.2, lng: 77.71, tz: '+05:30', image: img('1596176530529-78163a4f7af2'), terminals: { '6E': 'T1', QP: 'T1', IX: 'T1', '*': 'T2' } },
  { code: 'GOI', city: 'Goa', name: 'Dabolim Airport', country: 'India', countryCode: 'IN', lat: 15.38, lng: 73.83, tz: '+05:30', image: img('1614082242765-7c98ca0f3df3') },
  { code: 'HYD', city: 'Hyderabad', name: 'Rajiv Gandhi Intl', country: 'India', countryCode: 'IN', lat: 17.24, lng: 78.43, tz: '+05:30', image: img('1551161242-b5af797b7233') },
  { code: 'MAA', city: 'Chennai', name: 'Chennai Intl', country: 'India', countryCode: 'IN', lat: 12.99, lng: 80.17, tz: '+05:30', image: img('1582510003544-4d00b7f74220'), terminals: { '*': 'T1' } },
  { code: 'CCU', city: 'Kolkata', name: 'Netaji Subhas Chandra Bose Intl', country: 'India', countryCode: 'IN', lat: 22.65, lng: 88.45, tz: '+05:30', image: img('1558431382-27e303142255'), terminals: { '*': 'T2' } },
  { code: 'COK', city: 'Kochi', name: 'Cochin Intl', country: 'India', countryCode: 'IN', lat: 10.15, lng: 76.4, tz: '+05:30', image: img('1602216056096-3b40cc0c9944'), terminals: { '*': 'T1' } },
  { code: 'JAI', city: 'Jaipur', name: 'Jaipur Intl', country: 'India', countryCode: 'IN', lat: 26.82, lng: 75.81, tz: '+05:30', image: img('1477587458883-47145ed94245'), terminals: { '*': 'T2' } },
  { code: 'PNQ', city: 'Pune', name: 'Pune Intl', country: 'India', countryCode: 'IN', lat: 18.58, lng: 73.92, tz: '+05:30', image: img('1529253355930-ddbe423a2ac7') },
  { code: 'AMD', city: 'Ahmedabad', name: 'Sardar Vallabhbhai Patel Intl', country: 'India', countryCode: 'IN', lat: 23.07, lng: 72.63, tz: '+05:30', image: img('1524492412937-b28074a5d7da'), terminals: { '*': 'T1' } },
  { code: 'AGR', city: 'Agra', name: 'Agra Airport', country: 'India', countryCode: 'IN', lat: 27.16, lng: 77.96, tz: '+05:30', image: img('1564507592333-c60657eea523') },
  { code: 'LKO', city: 'Lucknow', name: 'Chaudhary Charan Singh Intl', country: 'India', countryCode: 'IN', lat: 26.76, lng: 80.89, tz: '+05:30', image: img('1548013146-72479768bada'), terminals: { '*': 'T3' } },
  { code: 'IXL', city: 'Leh', name: 'Kushok Bakula Rimpochee Airport', country: 'India', countryCode: 'IN', lat: 34.14, lng: 77.55, tz: '+05:30', image: img('1581791534721-e599df4417f7') },
  { code: 'DXB', city: 'Dubai', name: 'Dubai Intl', country: 'United Arab Emirates', countryCode: 'AE', lat: 25.25, lng: 55.36, tz: '+04:00', image: img('1512453979798-5ea266f8880c'), terminals: { AI: 'T2', '*': 'T1' } },
  { code: 'AUH', city: 'Abu Dhabi', name: 'Zayed Intl', country: 'United Arab Emirates', countryCode: 'AE', lat: 24.43, lng: 54.65, tz: '+04:00', image: img('1512632578888-169bbbc64f33'), terminals: { '*': 'A' } },
  { code: 'SIN', city: 'Singapore', name: 'Changi Airport', country: 'Singapore', countryCode: 'SG', lat: 1.36, lng: 103.99, tz: '+08:00', image: img('1525625293386-3f8f99389edd'), terminals: { SQ: 'T3', '*': 'T2' } },
  { code: 'DPS', city: 'Bali', name: 'Ngurah Rai Intl', country: 'Indonesia', countryCode: 'ID', lat: -8.75, lng: 115.17, tz: '+08:00', image: img('1711609110590-5ad5c4599e56'), terminals: { '*': 'I' } },
  { code: 'BKK', city: 'Bangkok', name: 'Suvarnabhumi Airport', country: 'Thailand', countryCode: 'TH', lat: 13.69, lng: 100.75, tz: '+07:00', image: img('1508009603885-50cf7c579365') },
  { code: 'HKT', city: 'Phuket', name: 'Phuket Intl', country: 'Thailand', countryCode: 'TH', lat: 8.11, lng: 98.32, tz: '+07:00', image: img('1589394815804-964ed0be2eb5') },
  { code: 'KUL', city: 'Kuala Lumpur', name: 'Kuala Lumpur Intl', country: 'Malaysia', countryCode: 'MY', lat: 2.75, lng: 101.71, tz: '+08:00', image: img('1596422846543-75c6fc197f07'), terminals: { '*': 'T1' } },
  { code: 'MLE', city: 'Malé', name: 'Velana Intl', country: 'Maldives', countryCode: 'MV', lat: 4.19, lng: 73.53, tz: '+05:00', image: img('1514282401047-d79a71a590e8') },
  { code: 'KTM', city: 'Kathmandu', name: 'Tribhuvan Intl', country: 'Nepal', countryCode: 'NP', lat: 27.7, lng: 85.36, tz: '+05:45', image: img('1544735716-392fe2489ffa') },
  { code: 'LHR', city: 'London', name: 'Heathrow Airport', country: 'United Kingdom', countryCode: 'GB', lat: 51.47, lng: -0.45, tz: '+01:00', image: img('1513635269975-59663e0ac1ad'), terminals: { AI: 'T2', '*': 'T4' } },
  { code: 'CDG', city: 'Paris', name: 'Charles de Gaulle', country: 'France', countryCode: 'FR', lat: 49.01, lng: 2.55, tz: '+02:00', image: img('1502602898657-3e91760cbb34'), terminals: { '*': '2E' } },
];

export const airportByCode = (code: string) => AIRPORTS.find((a) => a.code === code);

export const POPULAR = ['BOM', 'DEL', 'BLR', 'GOI', 'HYD', 'MAA', 'CCU', 'DXB', 'SIN'];

export interface AirlineRow {
  code: string;
  name: string;
  logo: string;
  short: string[];
  long: string[];
  /** fare multiplier */
  factor: number;
}

export const AIRLINES: Record<string, AirlineRow> = {
  '6E': { code: '6E', name: 'IndiGo', logo: '/EdgeRewards3.0/assets/logos/indigo.svg', short: ['Airbus A320neo', 'Airbus A321neo'], long: ['Airbus A321neo'], factor: 1 },
  AI: { code: 'AI', name: 'Air India', logo: '/EdgeRewards3.0/assets/logos/air-india.svg', short: ['Airbus A320neo', 'Airbus A321'], long: ['Boeing 787-8'], factor: 1.08 },
  QP: { code: 'QP', name: 'Akasa Air', logo: '/EdgeRewards3.0/assets/logos/akasa-air.svg', short: ['Boeing 737 MAX 8'], long: ['Boeing 737 MAX 8'], factor: 0.96 },
  IX: { code: 'IX', name: 'Air India Express', logo: '/EdgeRewards3.0/assets/logos/air-india-express.svg', short: ['Boeing 737-8'], long: ['Boeing 737-8'], factor: 0.93 },
  SQ: { code: 'SQ', name: 'Singapore Airlines', logo: '/EdgeRewards3.0/assets/logos/singapore-airlines.svg', short: ['Boeing 737-8'], long: ['Airbus A350-900'], factor: 1.14 },
  EY: { code: 'EY', name: 'Etihad Airways', logo: '/EdgeRewards3.0/assets/logos/etihad.svg', short: ['Airbus A320'], long: ['Boeing 787-9'], factor: 1.1 },
  AF: { code: 'AF', name: 'Air France', logo: '/EdgeRewards3.0/assets/logos/air-france.svg', short: ['Airbus A320'], long: ['Boeing 777-300ER'], factor: 1.12 },
};

/** International destinations: who flies there direct from Indian gateways, and one-stop options. */
export const INTL: Record<string, { direct: string[]; via: [airline: string, hub: string][] }> = {
  DXB: { direct: ['6E', 'AI', 'IX'], via: [] },
  AUH: { direct: ['EY', '6E', 'AI'], via: [] },
  SIN: { direct: ['SQ', 'AI', '6E'], via: [] },
  KUL: { direct: ['6E', 'AI'], via: [['SQ', 'SIN']] },
  BKK: { direct: ['6E', 'AI'], via: [] },
  HKT: { direct: ['6E'], via: [['SQ', 'SIN']] },
  DPS: { direct: ['6E'], via: [['SQ', 'SIN']] },
  MLE: { direct: ['6E', 'AI'], via: [] },
  KTM: { direct: ['6E', 'AI'], via: [] },
  LHR: { direct: ['AI'], via: [['EY', 'AUH'], ['AF', 'CDG']] },
  CDG: { direct: ['AF', 'AI'], via: [['EY', 'AUH']] },
};
export const GATEWAYS = ['BOM', 'DEL', 'BLR', 'HYD', 'MAA', 'COK', 'CCU'];
export const METROS = ['BOM', 'DEL', 'BLR', 'HYD', 'MAA', 'CCU'];

export interface Template {
  flightNo: string;
  /** minutes after local midnight */
  dep: number;
  dur: number;
  aircraft: string;
  soldOut?: boolean;
  seatsLeft?: number;
}

const t = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
};

/** The demo route is hand-made so the story is stable: IndiGo 6E 5102 at 07:05, Akasa QP 1311… */
export const TEMPLATES: Record<string, Template[]> = {
  'BOM-GOI': [
    { flightNo: '6E 5102', dep: t('07:05'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'QP 1311', dep: t('09:40'), dur: 75, aircraft: 'Boeing 737 MAX 8' },
    { flightNo: '6E 6157', dep: t('11:20'), dur: 75, aircraft: 'Airbus A321neo', soldOut: true },
    { flightNo: 'AI 2861', dep: t('12:15'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'IX 1271', dep: t('14:20'), dur: 80, aircraft: 'Boeing 737-8' },
    { flightNo: '6E 6013', dep: t('17:45'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'QP 1314', dep: t('19:30'), dur: 75, aircraft: 'Boeing 737 MAX 8', seatsLeft: 2 },
    { flightNo: '6E 5395', dep: t('21:50'), dur: 75, aircraft: 'Airbus A320neo' },
  ],
  'GOI-BOM': [
    { flightNo: '6E 5103', dep: t('09:05'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'QP 1312', dep: t('11:40'), dur: 70, aircraft: 'Boeing 737 MAX 8' },
    { flightNo: 'AI 2862', dep: t('14:10'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'IX 1272', dep: t('16:30'), dur: 80, aircraft: 'Boeing 737-8', seatsLeft: 3 },
    { flightNo: '6E 6014', dep: t('19:45'), dur: 75, aircraft: 'Airbus A320neo' },
    { flightNo: 'QP 1315', dep: t('21:30'), dur: 70, aircraft: 'Boeing 737 MAX 8' },
    { flightNo: '6E 5396', dep: t('23:55'), dur: 75, aircraft: 'Airbus A320neo' },
  ],
};

export const MEALS = [
  { id: 'm_idli', name: 'Idli, vada and sambar', desc: 'Two idlis, a medu vada, sambar and coconut chutney', veg: true, image: unsplash('1630383249896-424e482df921', 600), inr: 350 },
  { id: 'm_paneer', name: 'Grilled paneer sandwich', desc: 'Tandoori paneer, peppers and mint mayo on multigrain', veg: true, image: unsplash('1528735602780-2552fd46c7af', 600), inr: 400 },
  { id: 'm_vbiryani', name: 'Vegetable biryani', desc: 'Basmati rice, seasonal vegetables, raita on the side', veg: true, image: unsplash('1512058564366-18510be2db19', 600), inr: 450 },
  { id: 'm_cbiryani', name: 'Chicken biryani', desc: 'Hyderabadi dum biryani with mirchi ka salan', veg: false, image: unsplash('1589302168068-964664d93dc0', 600), inr: 500 },
  { id: 'm_club', name: 'Chicken club sandwich', desc: 'Roast chicken, egg, lettuce and tomato', veg: false, image: unsplash('1553909489-cd47e0907980', 600), inr: 450 },
  { id: 'm_fruit', name: 'Seasonal fruit bowl', desc: 'Freshly cut fruit, no added sugar', veg: true, image: unsplash('1490474418585-ba9bad8fd0ea', 600), inr: 300 },
];

export const BAGS = [
  { id: 'bag_3', label: '+3 kg', inr: 1350 },
  { id: 'bag_5', label: '+5 kg', inr: 2250 },
  { id: 'bag_10', label: '+10 kg', inr: 4500 },
  { id: 'bag_15', label: '+15 kg', inr: 6750 },
];

export const INSURANCE = {
  title: 'Trip Secure',
  inrPerTraveller: 199,
  covers: ['Flight delayed 2+ hours: ₹1,500', 'Lost or delayed bags: up to ₹10,000', 'Trip cancelled for medical reasons', 'Medical emergency on the trip: up to ₹2 lakh'],
};

/** Trending destinations from the customer's home city. */
export const TRENDING = [
  { code: 'GOI', sub: 'Beaches · Non-stop 1h 15m', tag: 'Long weekend' },
  { code: 'JAI', sub: 'Forts and palaces · Non-stop', tag: 'Winter pick' },
  { code: 'COK', sub: 'Backwaters · Non-stop', tag: 'Monsoon green' },
  { code: 'DXB', sub: 'Non-stop 3h 15m', tag: 'Zero convenience fee' },
  { code: 'SIN', sub: 'Non-stop 5h 30m', tag: 'Miles sweet spot' },
  { code: 'DPS', sub: 'Non-stop or via Singapore', tag: 'Visa on arrival' },
  { code: 'MLE', sub: 'Non-stop 2h 10m', tag: 'Overwater villas' },
  { code: 'BKK', sub: 'Non-stop 4h 20m', tag: 'Fares down 12%' },
];
