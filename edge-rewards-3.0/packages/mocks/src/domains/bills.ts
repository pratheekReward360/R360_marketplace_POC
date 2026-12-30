// Bill Pay mock back end — BBPS utilities + Axis credit card bills paid with points.
import { bills, type HomeFeed, type SearchHit } from '@edge/api';
import { fmtDayMonth, inrToPoints, isoDay, pointsToInr } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { dayIn, isoIn, logo, paginate } from '../util';
import { onPaid } from '../shared/payments';
import { recordOrder } from '../shared/orders';
import { notify } from '../shared/notifications';
import { balance, earnPoints } from '../shared/wallet';
import { cards, customer } from '../shared/account';

type CategoryId = bills.BillCategoryId;
type Biller = bills.Biller;
type Receipt = bills.BillReceipt;
type AutopayInput = bills.AutopayInput;

/* ------------------------------------------------------------------ catalogue */

const CATEGORY: Record<CategoryId, { name: string; short: string; icon: string; byState: boolean }> = {
  electricity: { name: 'Electricity', short: 'Electricity', icon: 'zap', byState: true },
  mobile: { name: 'Mobile postpaid', short: 'Mobile', icon: 'smartphone', byState: false },
  broadband: { name: 'Broadband', short: 'Broadband', icon: 'wifi', byState: false },
  dth: { name: 'DTH', short: 'DTH', icon: 'tv', byState: false },
  gas: { name: 'Piped gas', short: 'Piped gas', icon: 'gas', byState: true },
  water: { name: 'Water', short: 'Water', icon: 'water', byState: true },
  fastag: { name: 'FASTag', short: 'FASTag', icon: 'car', byState: false },
  insurance: { name: 'Insurance', short: 'Insurance', icon: 'shield', byState: false },
  'credit-card': { name: 'Credit card', short: 'Credit card', icon: 'credit-card', byState: false },
  lpg: { name: 'LPG cylinder', short: 'LPG', icon: 'lpg', byState: false },
  education: { name: 'Education fees', short: 'Education', icon: 'education', byState: false },
  municipal: { name: 'Property tax', short: 'Property tax', icon: 'bank', byState: true },
};
const ORDER: CategoryId[] = ['electricity', 'mobile', 'broadband', 'dth', 'gas', 'water', 'fastag', 'insurance', 'credit-card', 'lpg', 'education', 'municipal'];

type Field = Biller['fields'][number];
const F = {
  consumer: (digits: number, example: string, hint = 'Top left of your bill, under your name'): Field => ({ key: 'consumer', label: 'Consumer number', placeholder: `${digits}-digit consumer number`, hint, pattern: `^\\d{${digits}}$`, inputMode: 'numeric', example }),
  ca: (digits: number, example: string): Field => ({ key: 'consumer', label: 'CA number', placeholder: `${digits}-digit contract account number`, hint: 'Printed as “CA No.” on the top of your bill', pattern: `^\\d{${digits}}$`, inputMode: 'numeric', example }),
  account: (label: string, digits: number, example: string, hint: string): Field => ({ key: 'consumer', label, placeholder: `${digits}-digit ${label.toLowerCase()}`, hint, pattern: `^\\d{${digits}}$`, inputMode: 'numeric', example }),
  mobile: (hint = 'The postpaid number you want to pay for'): Field => ({ key: 'consumer', label: 'Mobile number', placeholder: '10-digit mobile number', hint, pattern: '^[6-9]\\d{9}$', inputMode: 'tel', example: '9820043210' }),
  vehicle: (): Field => ({ key: 'consumer', label: 'Vehicle number', placeholder: 'e.g. MH02EK4521', hint: 'As on your RC, without spaces', pattern: '^[A-Za-z]{2}\\d{1,2}[A-Za-z]{0,3}\\d{4}$', inputMode: 'text', example: 'MH04KL7781' }),
  text: (label: string, example: string, hint: string, pattern = '^[A-Za-z0-9]{6,16}$'): Field => ({ key: 'consumer', label, placeholder: label, hint, pattern, inputMode: 'text', example }),
  last4: (): Field => ({ key: 'last4', label: 'Last 4 digits of the card', placeholder: '4 digits', hint: 'From the front of your card', pattern: '^\\d{4}$', inputMode: 'numeric', example: '7712' }),
};

const MH = ['Maharashtra'];
function b(id: string, name: string, shortName: string, category: CategoryId, fields: Field[], o: { states?: string[] | null; logo?: string | null; mode?: 'fetch' | 'recharge'; popular?: boolean; href?: string } = {}): Biller {
  return {
    id,
    name,
    shortName,
    category,
    logo: o.logo ?? null,
    icon: CATEGORY[category].icon,
    states: o.states ?? null,
    fields,
    mode: o.mode ?? 'fetch',
    popular: o.popular ?? false,
    href: o.href ?? `/bills/add/${id}`,
  };
}

const BILLERS: Biller[] = [
  // Electricity (by state)
  b('adani-electricity-mumbai', 'Adani Electricity Mumbai', 'Adani Electricity', 'electricity', [F.consumer(9, '152009317')], { states: MH, popular: true }),
  b('tata-power-mumbai', 'Tata Power — Mumbai', 'Tata Power', 'electricity', [F.ca(12, '900002481736')], { logo: logo('tata-power'), states: MH, popular: true }),
  b('best-mumbai', 'BEST Undertaking (Mumbai)', 'BEST', 'electricity', [F.consumer(10, '1020338841')], { states: MH }),
  b('msedcl', 'MSEDCL — Mahavitaran', 'Mahavitaran', 'electricity', [F.consumer(12, '170019284451')], { states: MH, popular: true }),
  b('torrent-power', 'Torrent Power', 'Torrent Power', 'electricity', [F.account('Service number', 10, '4012218845', 'Top right of your bill')], { states: ['Gujarat', 'Maharashtra', 'Uttar Pradesh'] }),
  b('bescom', 'BESCOM — Bengaluru', 'BESCOM', 'electricity', [F.account('Account ID', 10, '7421039902', 'On the top left of your bill')], { states: ['Karnataka'], popular: true }),
  b('bses-rajdhani', 'BSES Rajdhani Power', 'BSES Rajdhani', 'electricity', [F.ca(9, '150772210')], { states: ['Delhi'], popular: true }),
  b('bses-yamuna', 'BSES Yamuna Power', 'BSES Yamuna', 'electricity', [F.ca(9, '101928374')], { states: ['Delhi'] }),
  b('tata-power-ddl', 'Tata Power — Delhi (TPDDL)', 'Tata Power-DDL', 'electricity', [F.ca(11, '60012284731')], { logo: logo('tata-power'), states: ['Delhi'] }),
  b('tnpdcl', 'TNPDCL (formerly TANGEDCO)', 'TNPDCL', 'electricity', [F.account('Service number', 12, '090010042231', 'Top of your bill, after the region code')], { states: ['Tamil Nadu'] }),
  b('tgspdcl', 'TGSPDCL — Telangana South', 'TGSPDCL', 'electricity', [F.account('Unique service number', 9, '110432871', 'Printed as USC No.')], { states: ['Telangana'] }),
  b('cesc', 'CESC Limited', 'CESC', 'electricity', [F.consumer(11, '01020304050')], { states: ['West Bengal'] }),
  b('uppcl-urban', 'UPPCL (Urban)', 'UPPCL', 'electricity', [F.account('Account number', 10, '2918374650', 'Top left of your bill')], { states: ['Uttar Pradesh'] }),
  b('kseb', 'KSEB Ltd', 'KSEB', 'electricity', [F.consumer(13, '1155660012345')], { states: ['Kerala'] }),
  // Mobile postpaid
  b('airtel-postpaid', 'Airtel Postpaid', 'Airtel Postpaid', 'mobile', [F.mobile()], { logo: logo('airtel'), popular: true }),
  b('jio-postpaid', 'Jio Postpaid', 'Jio Postpaid', 'mobile', [F.mobile()], { logo: logo('jio'), popular: true }),
  b('vi-postpaid', 'Vi Postpaid', 'Vi Postpaid', 'mobile', [F.mobile()], { popular: true }),
  b('bsnl-postpaid', 'BSNL Mobile Postpaid', 'BSNL Postpaid', 'mobile', [F.mobile()]),
  // Broadband
  b('act-fibernet', 'ACT Fibernet', 'ACT Fibernet', 'broadband', [F.account('Account number', 10, '1023456789', 'In your welcome email and on the ACT app')], { popular: true }),
  b('airtel-xstream-fiber', 'Airtel Xstream Fiber', 'Airtel Xstream Fiber', 'broadband', [F.text('Broadband ID', '02240012345', 'Starts with your city STD code', '^\\d{8,12}$')], { logo: logo('airtel'), popular: true }),
  b('jiofiber', 'JioFiber', 'JioFiber', 'broadband', [F.mobile('The mobile number linked to JioFiber')], { logo: logo('jio'), popular: true }),
  b('hathway', 'Hathway Broadband', 'Hathway', 'broadband', [F.text('Customer ID', 'HW1234567', 'On your Hathway invoice')]),
  b('tata-play-fiber', 'Tata Play Fiber', 'Tata Play Fiber', 'broadband', [F.account('Subscriber ID', 10, '1300422918', 'On the Tata Play Fiber app')]),
  b('excitel', 'Excitel Broadband', 'Excitel', 'broadband', [F.text('Username', 'excitel4821', 'Your Excitel login', '^[A-Za-z0-9._]{4,20}$')]),
  // DTH (recharge)
  b('tata-play', 'Tata Play (DTH)', 'Tata Play', 'dth', [F.account('Subscriber ID', 10, '1040772219', 'Press the Home key on your remote, then My Account')], { mode: 'recharge', popular: true }),
  b('airtel-dth', 'Airtel Digital TV', 'Airtel Digital TV', 'dth', [F.account('Customer ID', 10, '3000188421', 'Starts with 3, on the Airtel Thanks app')], { logo: logo('airtel'), mode: 'recharge', popular: true }),
  b('dish-tv', 'Dish TV', 'Dish TV', 'dth', [F.account('Viewing card number', 11, '01522334455', 'On the card inside your set-top box')], { mode: 'recharge' }),
  b('d2h', 'd2h', 'd2h', 'dth', [F.account('Customer ID', 10, '1200388814', 'On the d2h app or your welcome kit')], { mode: 'recharge' }),
  b('sun-direct', 'Sun Direct', 'Sun Direct', 'dth', [F.account('Smart card number', 11, '41002288730', 'On the smart card in your set-top box')], { mode: 'recharge' }),
  // Piped gas (by state)
  b('mahanagar-gas', 'Mahanagar Gas (MGL)', 'Mahanagar Gas', 'gas', [F.account('CA number', 12, '210000448812', 'Top left of your MGL bill')], { states: MH, popular: true }),
  b('mngl', 'Maharashtra Natural Gas (MNGL)', 'MNGL', 'gas', [F.account('BP number', 10, '5000382211', 'Business partner number on your bill')], { states: MH }),
  b('igl', 'Indraprastha Gas (IGL)', 'IGL', 'gas', [F.account('BP number', 10, '5000127734', 'Business partner number on your bill')], { states: ['Delhi', 'Uttar Pradesh', 'Haryana'], popular: true }),
  b('gujarat-gas', 'Gujarat Gas', 'Gujarat Gas', 'gas', [F.account('Customer ID', 10, '1000448821', 'On your Gujarat Gas bill')], { states: ['Gujarat', 'Maharashtra'] }),
  b('adani-total-gas', 'Adani Total Gas', 'Adani Total Gas', 'gas', [F.account('Customer ID', 10, '1001998812', 'On your Adani Total Gas bill')], { states: ['Gujarat', 'Haryana', 'Uttar Pradesh', 'Rajasthan'] }),
  b('bhagyanagar-gas', 'Bhagyanagar Gas', 'Bhagyanagar Gas', 'gas', [F.account('Customer ID', 9, '700112233', 'On your BGL bill')], { states: ['Telangana', 'Andhra Pradesh'] }),
  // Water (by state)
  b('mcgm-water', 'Municipal Corporation of Greater Mumbai — Water', 'MCGM Water', 'water', [F.account('Consumer number', 9, '120044871', 'Printed as "Consumer No." on your water bill')], { states: MH, popular: true }),
  b('pmc-water', 'Pune Municipal Corporation — Water', 'PMC Water', 'water', [F.account('Consumer number', 10, '3100449821', 'On your PMC water bill')], { states: MH }),
  b('djb', 'Delhi Jal Board', 'Delhi Jal Board', 'water', [F.account('K number', 10, '2110330044', 'K No. on top of your bill')], { states: ['Delhi'], popular: true }),
  b('bwssb', 'BWSSB — Bengaluru Water', 'BWSSB', 'water', [F.text('RR number', 'E1234567', 'On your BWSSB bill')], { states: ['Karnataka'] }),
  b('hmwssb', 'Hyderabad Metro Water (HMWSSB)', 'HMWSSB', 'water', [F.account('CAN number', 9, '012345678', 'Customer account number on your bill')], { states: ['Telangana'] }),
  b('chennai-metrowater', 'Chennai Metrowater', 'Chennai Metrowater', 'water', [F.text('CMWSSB number', '09A123456', 'On your water tax receipt')], { states: ['Tamil Nadu'] }),
  // FASTag (recharge)
  b('axis-fastag', 'Axis Bank FASTag', 'Axis Bank FASTag', 'fastag', [F.vehicle()], { mode: 'recharge', popular: true }),
  b('hdfc-fastag', 'HDFC Bank FASTag', 'HDFC Bank FASTag', 'fastag', [F.vehicle()], { mode: 'recharge' }),
  b('icici-fastag', 'ICICI Bank FASTag', 'ICICI Bank FASTag', 'fastag', [F.vehicle()], { mode: 'recharge' }),
  b('sbi-fastag', 'SBI FASTag', 'SBI FASTag', 'fastag', [F.vehicle()], { mode: 'recharge' }),
  b('idfc-fastag', 'IDFC FIRST Bank FASTag', 'IDFC FIRST FASTag', 'fastag', [F.vehicle()], { mode: 'recharge' }),
  // Insurance
  b('lic', 'Life Insurance Corporation of India', 'LIC', 'insurance', [F.account('Policy number', 9, '912345678', 'On your policy bond')], { popular: true }),
  b('axis-max-life', 'Axis Max Life Insurance', 'Axis Max Life', 'insurance', [F.account('Policy number', 9, '104882231', 'On your policy document')], { popular: true }),
  b('hdfc-life', 'HDFC Life', 'HDFC Life', 'insurance', [F.account('Policy number', 8, '23004412', 'On your premium notice')]),
  b('icici-pru-life', 'ICICI Prudential Life', 'ICICI Pru Life', 'insurance', [F.account('Policy number', 8, '18822304', 'On your premium notice')]),
  b('sbi-life', 'SBI Life Insurance', 'SBI Life', 'insurance', [F.account('Policy number', 11, '35004412887', 'On your policy bond')]),
  b('star-health', 'Star Health Insurance', 'Star Health', 'insurance', [F.text('Policy number', 'P1611001234', 'Starts with P, on your policy schedule', '^[A-Za-z0-9/]{8,24}$')]),
  // Credit cards
  b('axis-credit-card', 'Axis Bank Credit Card', 'Axis Bank Credit Card', 'credit-card', [F.last4()], { popular: true, href: '/bills/card' }),
  b('hdfc-credit-card', 'HDFC Bank Credit Card', 'HDFC Bank Credit Card', 'credit-card', [F.last4(), { ...F.mobile('Mobile number registered with the card'), key: 'mobile' }]),
  b('icici-credit-card', 'ICICI Bank Credit Card', 'ICICI Bank Credit Card', 'credit-card', [F.last4(), { ...F.mobile('Mobile number registered with the card'), key: 'mobile' }]),
  b('sbi-card', 'SBI Card', 'SBI Card', 'credit-card', [F.last4(), { ...F.mobile('Mobile number registered with the card'), key: 'mobile' }]),
  b('kotak-credit-card', 'Kotak Mahindra Bank Credit Card', 'Kotak Credit Card', 'credit-card', [F.last4(), { ...F.mobile('Mobile number registered with the card'), key: 'mobile' }]),
  // LPG
  b('indane', 'Indane Gas (IndianOil)', 'Indane', 'lpg', [F.mobile('Mobile number registered with your distributor')], { popular: true }),
  b('bharatgas', 'Bharatgas (BPCL)', 'Bharatgas', 'lpg', [F.mobile('Mobile number registered with your distributor')], { popular: true }),
  b('hp-gas', 'HP Gas', 'HP Gas', 'lpg', [F.mobile('Mobile number registered with your distributor')]),
  // Property tax (by state)
  b('mcgm-property-tax', 'Municipal Corporation of Greater Mumbai — Property tax', 'MCGM Property tax', 'municipal', [F.account('Property account number', 10, '2104338812', 'On your property tax bill')], { states: MH, popular: true }),
  b('pmc-property-tax', 'Pune Municipal Corporation — Property tax', 'PMC Property tax', 'municipal', [F.account('Property ID', 10, '3100882214', 'On your PMC tax bill')], { states: MH }),
  b('bbmp-property-tax', 'BBMP — Bengaluru Property tax', 'BBMP Property tax', 'municipal', [F.account('Application number', 10, '1042233419', 'On your BBMP SAS receipt')], { states: ['Karnataka'], popular: true }),
  b('mcd-property-tax', 'Municipal Corporation of Delhi — Property tax', 'MCD Property tax', 'municipal', [F.account('Property ID', 10, '5001223344', 'On your MCD property tax notice')], { states: ['Delhi'] }),
  b('ghmc-property-tax', 'GHMC — Hyderabad Property tax', 'GHMC Property tax', 'municipal', [F.account('PTIN', 10, '1150442233', 'Property tax identification number')], { states: ['Telangana'] }),
  // Education
  b('nmims', 'NMIMS — Narsee Monjee Institute', 'NMIMS', 'education', [F.text('Student ID', '80312400123', 'On your student ID card', '^\\d{8,12}$')], { popular: true }),
  b('amity-university', 'Amity University', 'Amity University', 'education', [F.text('Enrolment number', 'A12405224001', 'On your fee receipt')]),
  b('ryan-international', 'Ryan International Schools', 'Ryan International', 'education', [F.text('Student ID', 'RIS2210044', 'On the school fee card')]),
  b('dps-society', 'Delhi Public School Society', 'DPS', 'education', [F.text('Admission number', 'DPS2019884', 'On the fee challan')]),
  b('manipal', 'Manipal Academy of Higher Education', 'Manipal (MAHE)', 'education', [F.text('Registration number', '230911204', 'On your MAHE ID card', '^\\d{9}$')]),
];
const billerById = (id: string) => BILLERS.find((x) => x.id === id);

/* ------------------------------------------------------------------ state */

interface BillRec {
  id: string;
  number: string;
  period: string;
  billDate: string;
  dueOn: string;
  amountInr: number;
  breakup: { label: string; amountInr: number }[];
  partialAllowed: boolean;
}
interface AccountRec {
  id: string;
  billerId: string;
  nickname: string | null;
  fields: Record<string, string>;
  consumer: string;
  customerName: string;
  bill: BillRec | null;
  balanceInr: number | null;
  lowBalanceInr: number | null;
  autopay: AutopayInput | null;
  nextBillOn: string | null;
  addedAt: string;
}
interface DraftRec {
  id: string;
  kind: 'bill' | 'card_bill';
  accountId: string;
  cardId: string | null;
  title: string;
  amountInr: number;
  totalPoints: number;
  expiresAt: string;
}
interface State {
  accounts: AccountRec[];
  receipts: Receipt[];
  cards: Record<string, { paidInr: number }>;
  drafts: Record<string, DraftRec>;
}

// Same short months as the app's date formatter (en-IN writes "Sept").
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const monthLabel = (offset: number) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
const monthShort = (offset: number) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  return MONTHS[d.getMonth()]!;
};
const todayIso = () => isoDay(new Date());
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const inDays = (iso: string) => daysBetween(todayIso(), iso.slice(0, 10));
const addDays = (iso: string, n: number) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return isoDay(d);
};
/** One masked-id format everywhere: "<Label> •••• <last 4>". */
const mask = (v: string, label: string) => `${label} •••• ${v.slice(-4)}`;
const bbpsRef = () => `AX${newRef(11)}`;
const txnId = () => `EDG${Date.now().toString().slice(-6)}${newRef(4)}`;
const REF_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Deterministic reference for seeded receipts (same every reset). */
function stableRef(seed: string, len: number) {
  let h = 0x811c9dc5;
  let out = '';
  for (let i = 0; out.length < len; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i % seed.length) ^ i, 16777619) >>> 0;
    out += REF_ABC[h % REF_ABC.length];
  }
  return out;
}

const BURGUNDY = cards.find((c) => c.id === 'card_burgundy')!;
const DEBIT = cards.find((c) => c.id === 'card_debit')!;
const shortCard = (c: { name: string; last4: string }) => `${c.name.replace('Axis Bank ', '')} •••• ${c.last4}`;

function receiptSeed(o: {
  id: string;
  accountId: string;
  billerId: string;
  consumer: string;
  amountInr: number;
  daysAgo: number;
  period: string | null;
  pay: 'points' | 'card' | 'mix' | 'debit';
  autopay?: boolean;
  kind?: 'bill' | 'card_bill';
  billerName?: string;
}): Receipt {
  const biller = billerById(o.billerId);
  const category = biller?.category ?? 'credit-card';
  const pts = o.pay === 'points' ? inrToPoints(o.amountInr) : o.pay === 'mix' ? Math.round(inrToPoints(o.amountInr) / 2 / 10) * 10 : 0;
  const inr = Math.max(0, o.amountInr - pointsToInr(pts));
  const card = o.pay === 'debit' || o.kind === 'card_bill' ? DEBIT : BURGUNDY;
  const via = inr === 0 ? 'EDGE REWARD Points' : pts > 0 ? `Points + ${shortCard(card)}` : shortCard(card);
  return {
    id: o.id,
    kind: o.kind ?? 'bill',
    accountId: o.accountId,
    billerName: o.billerName ?? biller?.shortName ?? 'Biller',
    category,
    categoryName: CATEGORY[category].name,
    logo: biller?.logo ?? null,
    icon: CATEGORY[category].icon,
    consumer: o.consumer,
    customerName: 'AARAV KAPOOR',
    period: o.period,
    amountInr: o.amountInr,
    paid: { points: pts, inr, cardLast4: inr > 0 ? card.last4 : null },
    via,
    earnedPoints: inr > 0 && o.kind !== 'card_bill' ? earnFor(card.id, inr) : 0,
    bbpsRef: `AX${stableRef(o.id, 11)}`,
    txnId: `EDG${String(100000 + ((o.daysAgo * 7919) % 899999))}${stableRef(o.id + 't', 4)}`,
    paidAt: isoIn(-o.daysAgo, 9 + (o.daysAgo % 9), (o.daysAgo * 7) % 60),
    status: { code: 'paid', label: 'Paid', tone: 'success' },
    autopay: o.autopay ?? false,
  };
}

/** Points earned on the card part: the card's earn rate ("15 pts per ₹200"). */
function earnFor(cardId: string | undefined, inr: number) {
  const c = cards.find((x) => x.id === cardId);
  const m = c?.earnRate.match(/(\d+) pts? per ₹(\d+)/);
  if (!m) return 0;
  return Math.floor(inr / Number(m[2])) * Number(m[1]);
}

function seed(): State {
  const adani = '152004822';
  const airtel = '9820043210';
  const act = '1023884471';
  const mgl = '210000771204';
  const tplay = '1040556612';
  const accounts: AccountRec[] = [
    {
      id: 'adani-electricity',
      billerId: 'adani-electricity-mumbai',
      nickname: 'Home',
      fields: { consumer: adani },
      consumer: mask(adani, 'Consumer no.'),
      customerName: 'AARAV KAPOOR',
      bill: {
        id: 'bill_adani_cur',
        number: 'AEML/0926/4482231',
        period: monthLabel(-1),
        billDate: dayIn(-8),
        dueOn: dayIn(7),
        amountInr: 2340,
        breakup: [
          { label: 'Energy charges (412 units)', amountInr: 1612.4 },
          { label: 'Fixed charges', amountInr: 160 },
          { label: 'Wheeling charges', amountInr: 254.6 },
          { label: 'Electricity duty', amountInr: 248.4 },
          { label: 'Tax on sale of electricity', amountInr: 64.6 },
        ],
        partialAllowed: false,
      },
      balanceInr: null,
      lowBalanceInr: null,
      autopay: null,
      nextBillOn: null,
      addedAt: isoIn(-400),
    },
    {
      id: 'airtel-postpaid',
      billerId: 'airtel-postpaid',
      nickname: 'My phone',
      fields: { consumer: airtel },
      consumer: mask(airtel, 'Mobile'),
      customerName: 'AARAV KAPOOR',
      bill: {
        id: 'bill_airtel_cur',
        number: 'BM2610/8812934',
        period: monthLabel(-1),
        billDate: dayIn(-6),
        dueOn: dayIn(11),
        amountInr: 999,
        breakup: [
          { label: 'Airtel Black ₹999 plan', amountInr: 846.61 },
          { label: 'GST (18%)', amountInr: 152.39 },
        ],
        partialAllowed: false,
      },
      balanceInr: null,
      lowBalanceInr: null,
      autopay: { enabled: true, maxInr: 1500, payFrom: 'points_card', cardId: 'card_burgundy', payOn: 'on_due' },
      nextBillOn: null,
      addedAt: isoIn(-700),
    },
    {
      id: 'act-fibernet',
      billerId: 'act-fibernet',
      nickname: 'Home Wi\u2011Fi',
      fields: { consumer: act },
      consumer: mask(act, 'Account'),
      customerName: 'AARAV KAPOOR',
      bill: {
        id: 'bill_act_cur',
        number: 'ACT/MUM/10238844/10',
        period: monthLabel(0),
        billDate: dayIn(-3),
        dueOn: dayIn(14),
        amountInr: 1180,
        breakup: [
          { label: 'ACT Platinum 300 Mbps', amountInr: 1000 },
          { label: 'GST (18%)', amountInr: 180 },
        ],
        partialAllowed: false,
      },
      balanceInr: null,
      lowBalanceInr: null,
      autopay: null,
      nextBillOn: null,
      addedAt: isoIn(-260),
    },
    {
      id: 'fastag',
      billerId: 'axis-fastag',
      nickname: 'Creta',
      fields: { consumer: 'MH02EK4521' },
      consumer: 'MH02 EK 4521',
      customerName: 'AARAV KAPOOR',
      bill: null,
      balanceInr: 180,
      lowBalanceInr: 300,
      autopay: null,
      nextBillOn: null,
      addedAt: isoIn(-500),
    },
    {
      id: 'mahanagar-gas',
      billerId: 'mahanagar-gas',
      nickname: null,
      fields: { consumer: mgl },
      consumer: mask(mgl, 'CA'),
      customerName: 'AARAV KAPOOR',
      bill: null,
      balanceInr: null,
      lowBalanceInr: null,
      autopay: null,
      nextBillOn: dayIn(54),
      addedAt: isoIn(-380),
    },
    {
      id: 'tata-play',
      billerId: 'tata-play',
      nickname: 'Living room TV',
      fields: { consumer: tplay },
      consumer: mask(tplay, 'Subscriber ID'),
      customerName: 'AARAV KAPOOR',
      bill: null,
      balanceInr: 412,
      lowBalanceInr: 150,
      autopay: null,
      nextBillOn: null,
      addedAt: isoIn(-600),
    },
  ];

  const r = receiptSeed;
  const receipts: Receipt[] = [
    r({ id: 'bp_atlas_10', kind: 'card_bill', accountId: 'card-atlas', billerId: 'axis-credit-card', billerName: 'Atlas Credit Card', consumer: 'Card •••• 8817', amountInr: 6240, daysAgo: 4, period: monthShort(-1), pay: 'mix' }),
    r({ id: 'bp_mgl_10', accountId: 'mahanagar-gas', billerId: 'mahanagar-gas', consumer: mask(mgl, 'CA'), amountInr: 612, daysAgo: 5, period: `${monthShort(-2)}–${monthShort(-1)} ${new Date().getFullYear()}`, pay: 'points' }),
    r({ id: 'bp_tplay_10', accountId: 'tata-play', billerId: 'tata-play', consumer: mask(tplay, 'Subscriber ID'), amountInr: 449, daysAgo: 11, period: null, pay: 'card' }),
    r({ id: 'bp_fastag_10', accountId: 'fastag', billerId: 'axis-fastag', consumer: 'MH02 EK 4521', amountInr: 1000, daysAgo: 19, period: null, pay: 'card' }),
    r({ id: 'bp_burg_10', kind: 'card_bill', accountId: 'card-burgundy', billerId: 'axis-credit-card', billerName: 'Burgundy Credit Card', consumer: 'Card •••• 4521', amountInr: 15600, daysAgo: 27, period: monthShort(-2), pay: 'mix' }),
  ];
  const adaniPast = [2120, 2650, 2860, 2410, 1980];
  const actPast = [1180, 1180, 1180, 1180, 1180];
  const airtelPast = [999, 999, 1048, 999, 999];
  for (let k = 1; k <= 5; k++) {
    receipts.push(r({ id: `bp_adani_${k}`, accountId: 'adani-electricity', billerId: 'adani-electricity-mumbai', consumer: mask(adani, 'Consumer no.'), amountInr: adaniPast[k - 1]!, daysAgo: 30 * k - 6, period: monthLabel(-1 - k), pay: k % 2 ? 'points' : 'card' }));
    receipts.push(r({ id: `bp_airtel_${k}`, accountId: 'airtel-postpaid', billerId: 'airtel-postpaid', consumer: mask(airtel, 'Mobile'), amountInr: airtelPast[k - 1]!, daysAgo: 30 * k - 12, period: monthLabel(-1 - k), pay: 'mix', autopay: true }));
    receipts.push(r({ id: `bp_act_${k}`, accountId: 'act-fibernet', billerId: 'act-fibernet', consumer: mask(act, 'Account'), amountInr: actPast[k - 1]!, daysAgo: 30 * k - 15, period: monthLabel(-k), pay: k === 2 ? 'points' : 'card' }));
  }
  receipts.push(r({ id: 'bp_mgl_9', accountId: 'mahanagar-gas', billerId: 'mahanagar-gas', consumer: mask(mgl, 'CA'), amountInr: 588, daysAgo: 66, period: `${monthShort(-4)}–${monthShort(-3)} ${new Date().getFullYear()}`, pay: 'card' }));
  receipts.push(r({ id: 'bp_tplay_9', accountId: 'tata-play', billerId: 'tata-play', consumer: mask(tplay, 'Subscriber ID'), amountInr: 449, daysAgo: 41, period: null, pay: 'points' }));
  receipts.push(r({ id: 'bp_fastag_9', accountId: 'fastag', billerId: 'axis-fastag', consumer: 'MH02 EK 4521', amountInr: 500, daysAgo: 48, period: null, pay: 'points' }));
  receipts.sort((a, b2) => b2.paidAt.localeCompare(a.paidAt));

  return { accounts, receipts, cards: { card_atlas: { paidInr: 6240 } }, drafts: {} };
}

const state = slice<State>('bills.state', seed);

/* ------------------------------------------------------------------ views */

function cardBills(): bills.CardBill[] {
  const s = state.get();
  return cards
    .filter((c) => c.kind === 'credit' && c.bill)
    .map((c) => {
      const paid = s.cards[c.id]?.paidInr ?? 0;
      const total = Math.max(0, c.bill!.totalDueInr - paid);
      const accountId = c.id.replace('_', '-');
      const last = s.receipts.find((x) => x.accountId === accountId);
      return {
        cardId: c.id,
        accountId,
        name: c.name.replace('Axis Bank ', ''),
        network: c.network,
        last4: c.last4,
        art: c.art,
        statementInr: c.bill!.totalDueInr,
        totalDueInr: total,
        minDueInr: total === 0 ? 0 : Math.min(total, Math.max(0, c.bill!.minDueInr - paid)) || 0,
        paidInr: paid,
        statementOn: addDays(c.bill!.dueOn, -20),
        dueOn: c.bill!.dueOn,
        dueInDays: inDays(c.bill!.dueOn),
        lastPayment: last ? { id: last.id, amountInr: last.amountInr, paidAt: last.paidAt } : null,
      };
    });
}

function nextRun(a: AccountRec): string | null {
  if (!a.autopay?.enabled) return null;
  const due = a.bill?.dueOn ?? (a.nextBillOn ? addDays(a.nextBillOn, 15) : null);
  if (!due) return null;
  if (a.autopay.payOn === 'on_due') return due;
  if (a.autopay.payOn === 'before_due') return addDays(due, -3);
  const bd = a.bill?.billDate ?? a.nextBillOn;
  return bd && inDays(bd) >= 0 ? bd : todayIso();
}

function toBill(x: BillRec): bills.Bill {
  return { ...x, dueInDays: inDays(x.dueOn) };
}

function accountView(a: AccountRec): bills.BillAccount {
  const biller = billerById(a.billerId)!;
  const s = state.get();
  const last = s.receipts.find((x) => x.accountId === a.id);
  let status: bills.BillAccount['status'];
  if (biller.mode === 'recharge') {
    status = a.balanceInr !== null && a.lowBalanceInr !== null && a.balanceInr < a.lowBalanceInr ? 'low' : last && inDays(last.paidAt) > -31 ? 'paid' : 'no_bill';
  } else if (a.bill) {
    const d = inDays(a.bill.dueOn);
    status = d < 0 ? 'overdue' : a.autopay?.enabled && a.bill.amountInr <= a.autopay.maxInr ? 'autopay' : 'due';
  } else status = last ? 'paid' : 'no_bill';
  return {
    id: a.id,
    billerId: a.billerId,
    billerName: biller.shortName,
    category: biller.category,
    categoryName: CATEGORY[biller.category].name,
    nickname: a.nickname,
    consumer: a.consumer,
    customerName: a.customerName,
    logo: biller.logo,
    icon: biller.icon,
    status,
    bill: a.bill ? toBill(a.bill) : null,
    balanceInr: a.balanceInr,
    lowBalanceInr: a.lowBalanceInr,
    autopay: a.autopay ? { ...a.autopay, nextRunOn: nextRun(a) } : null,
    lastPayment: last ? { id: last.id, amountInr: last.amountInr, paidAt: last.paidAt } : null,
    nextBillOn: a.nextBillOn,
    mode: biller.mode,
    href: `/bills/${a.id}`,
  };
}

function cardAccountView(c: bills.CardBill): bills.BillAccount {
  const d = c.dueInDays;
  return {
    id: c.accountId,
    billerId: 'axis-credit-card',
    billerName: `${c.name}`,
    category: 'credit-card',
    categoryName: 'Credit card',
    nickname: c.network,
    consumer: `Card •••• ${c.last4}`,
    customerName: customer.name.toUpperCase(),
    logo: null,
    icon: 'credit-card',
    status: c.totalDueInr === 0 ? 'paid' : d < 0 ? 'overdue' : 'due',
    bill:
      c.totalDueInr === 0
        ? null
        : {
            id: `stmt_${c.cardId}`,
            number: `STMT-${c.last4}-${c.statementOn.replace(/-/g, '')}`,
            period: fmtDayMonth(c.statementOn),
            billDate: c.statementOn,
            dueOn: c.dueOn,
            dueInDays: d,
            amountInr: c.totalDueInr,
            breakup: [
              { label: 'Total due', amountInr: c.totalDueInr },
              { label: 'Minimum due', amountInr: c.minDueInr },
            ],
            partialAllowed: true,
          },
    balanceInr: null,
    lowBalanceInr: null,
    autopay: null,
    lastPayment: c.lastPayment,
    nextBillOn: c.totalDueInr === 0 ? addDays(c.statementOn, 30) : null,
    mode: 'fetch',
    href: `/bills/card?card=${c.cardId}`,
  };
}

const RANK: Record<bills.BillAccount['status'], number> = { overdue: 0, low: 1, due: 2, autopay: 3, paid: 4, no_bill: 5 };
function allAccounts(): bills.BillAccount[] {
  const list = [...cardBills().map(cardAccountView), ...state.get().accounts.map(accountView)];
  const when = (a: bills.BillAccount) => a.bill?.dueInDays ?? (a.status === 'low' ? -1 : 999);
  return list.sort((a, b2) => RANK[a.status] - RANK[b2.status] || when(a) - when(b2));
}

function timeline(accounts: bills.BillAccount[]): bills.TimelineItem[] {
  const items: bills.TimelineItem[] = [];
  for (const a of accounts) {
    if (a.bill && a.bill.dueInDays <= 30 && (a.status === 'due' || a.status === 'overdue' || a.status === 'autopay')) {
      items.push({ accountId: a.id, name: shortName(a), icon: a.icon, logo: a.logo, on: a.bill.dueOn, inDays: a.bill.dueInDays, amountInr: a.bill.amountInr, state: a.status, href: a.href });
    }
  }
  for (const r of state.get().receipts) {
    const d = inDays(r.paidAt);
    if (d < -7) break;
    const a = accounts.find((x) => x.id === r.accountId);
    items.push({ accountId: r.accountId, name: a ? shortName(a) : r.billerName, icon: r.icon, logo: r.logo, on: r.paidAt.slice(0, 10), inDays: d, amountInr: r.amountInr, state: 'paid', href: `/bills/receipts/${r.id}` });
  }
  return items.sort((x, y) => x.inDays - y.inDays);
}

function shortName(a: bills.BillAccount) {
  if (a.category === 'credit-card') return `${a.billerName.replace(' Credit Card', '')} card`;
  return CATEGORY[a.category].short;
}

function receiptOrFail(id: string) {
  return state.get().receipts.find((x) => x.id === id) ?? fail(404, 'not_found', 'Receipt not found');
}

/* ------------------------------------------------------------------ fetch simulation */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
}
const RANGE: Record<CategoryId, [number, number]> = {
  electricity: [640, 3400],
  mobile: [399, 1499],
  broadband: [589, 1499],
  dth: [0, 0],
  gas: [320, 980],
  water: [210, 1260],
  fastag: [0, 0],
  insurance: [8400, 26800],
  'credit-card': [3200, 42000],
  lpg: [853, 853],
  education: [24500, 86000],
  municipal: [3800, 21500],
};

function fakeBill(biller: Biller, key: string): BillRec {
  const h = hash(biller.id + key);
  const [lo, hi] = RANGE[biller.category];
  const amount = Math.round((lo + (h % Math.max(1, hi - lo))) / (biller.category === 'insurance' || biller.category === 'education' ? 10 : 1)) * (biller.category === 'insurance' || biller.category === 'education' ? 10 : 1);
  const due = 5 + (h % 16);
  const tax = Math.round((amount * 18) / 118);
  const energy = Math.round(amount * 0.72);
  const fixed = Math.round(amount * 0.17);
  const lines =
    biller.category === 'electricity'
      ? [
          { label: 'Energy charges', amountInr: energy },
          { label: 'Fixed and wheeling charges', amountInr: fixed },
          { label: 'Electricity duty and tax', amountInr: amount - energy - fixed },
        ]
      : biller.category === 'insurance' || biller.category === 'education' || biller.category === 'municipal'
        ? [{ label: biller.category === 'insurance' ? 'Premium' : biller.category === 'municipal' ? 'Property tax' : 'Term fee', amountInr: amount }]
        : [
            { label: 'Charges', amountInr: amount - tax },
            { label: 'GST (18%)', amountInr: tax },
          ];
  return {
    id: newId('bill'),
    number: `${biller.shortName.replace(/[^A-Z]/g, '').slice(0, 4) || 'BBPS'}/${newRef(8)}`,
    period: biller.category === 'insurance' ? 'Annual premium' : biller.category === 'education' ? 'Term 2 fees' : biller.category === 'municipal' ? `Half-year ${new Date().getFullYear()}` : biller.category === 'lpg' ? '14.2 kg cylinder refill' : monthLabel(-1),
    billDate: dayIn(-(h % 6) - 2),
    dueOn: dayIn(due),
    amountInr: amount,
    breakup: lines,
    partialAllowed: biller.category === 'credit-card' || biller.category === 'education',
  };
}

function validate(biller: Biller, fields: Record<string, string>) {
  for (const f of biller.fields) {
    const v = (fields[f.key] ?? '').replace(/\s+/g, '');
    if (!new RegExp(f.pattern).test(v)) fail(422, 'invalid_field', `Check the ${f.label.toLowerCase()}. It should look like ${f.example}.`, { field: f.key });
  }
  const main = (fields[biller.fields[0]!.key] ?? '').replace(/\s+/g, '');
  if (/^0000/.test(main)) fail(404, 'consumer_not_found', `${biller.shortName} could not find this ${biller.fields[0]!.label.toLowerCase()}. Check it on your latest bill.`);
  return main.toUpperCase();
}

function consumerLabel(biller: Biller, main: string) {
  if (biller.category === 'fastag') return main.replace(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$/, '$1$2 $3 $4').replace(/\s+/g, ' ');
  if (biller.category === 'mobile' || biller.category === 'lpg') return mask(main, 'Mobile');
  const label = biller.fields[0]!.label.replace(' number', ' no.');
  return mask(main, label);
}

/* ------------------------------------------------------------------ handlers */

handle(bills.overview, () => {
  const accounts = allAccounts();
  const tl = timeline(accounts);
  const due = tl.filter((x) => x.state !== 'paid' && x.inDays <= 30);
  const now = new Date();
  const monthStart = isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
  const paidThisMonth = state.get().receipts.filter((r) => r.paidAt.slice(0, 10) >= monthStart);
  const burg = cardBills().find((c) => c.cardId === 'card_burgundy');
  const pts = balance();
  return {
    due: {
      totalInr: due.reduce((a, x) => a + x.amountInr, 0),
      count: due.length,
      next: due.find((x) => x.state !== 'autopay') ?? due[0] ?? null,
      paidThisMonthInr: paidThisMonth.reduce((a, x) => a + x.amountInr, 0),
      paidCount: paidThisMonth.length,
    },
    timeline: tl,
    accounts,
    payByRewards: burg && burg.totalDueInr > 0 ? { cardId: burg.cardId, name: burg.name, last4: burg.last4, dueInr: burg.totalDueInr, coverInr: Math.min(burg.totalDueInr, pointsToInr(Math.floor(pts / 10) * 10)) } : null,
    autopayCount: accounts.filter((a) => a.autopay?.enabled).length,
    recent: state.get().receipts.slice(0, 3),
  };
});

handle(bills.categories, () =>
  ORDER.map((id) => ({ id, name: CATEGORY[id].name, icon: CATEGORY[id].icon, billers: BILLERS.filter((x) => x.category === id).length, byState: CATEGORY[id].byState })),
);

handle(bills.billers, ({ query }) => {
  const c = CATEGORY[query.category];
  if (!c) fail(404, 'unknown_category', 'We do not have this category yet');
  let items = BILLERS.filter((x) => x.category === query.category);
  const states = [...new Set(items.flatMap((x) => x.states ?? []))].sort();
  const st = c.byState ? (query.state ?? customerState()) : null;
  if (st && st !== 'all') items = items.filter((x) => !x.states || x.states.includes(st));
  if (query.q) {
    const q = query.q.trim().toLowerCase();
    items = items.filter((x) => `${x.name} ${x.shortName}`.toLowerCase().includes(q));
  }
  items = [...items].sort((a, b2) => Number(b2.popular) - Number(a.popular) || a.name.localeCompare(b2.name));
  return {
    category: { id: query.category, name: c.name, icon: c.icon, billers: BILLERS.filter((x) => x.category === query.category).length, byState: c.byState },
    states: c.byState ? states : [],
    defaultState: c.byState ? customerState() : null,
    state: st,
    items,
  };
});

/** Utilities default to the customer's state (Mumbai → Maharashtra). */
function customerState() {
  const byCity: Record<string, string> = { Mumbai: 'Maharashtra', Pune: 'Maharashtra', Delhi: 'Delhi', Bengaluru: 'Karnataka', Chennai: 'Tamil Nadu', Hyderabad: 'Telangana', Kolkata: 'West Bengal' };
  return byCity[customer.city] ?? 'Maharashtra';
}

handle(bills.biller, ({ params }) => {
  const x = billerById(params.id) ?? fail(404, 'not_found', 'Biller not found');
  const c = CATEGORY[x.category];
  const saved = state.get().accounts.find((a) => a.billerId === x.id);
  return { ...x, category: { id: x.category, name: c.name, icon: c.icon, billers: BILLERS.filter((y) => y.category === x.category).length, byState: c.byState }, savedAccountId: saved?.id ?? null };
});

handle(bills.fetchBill, ({ params, body }) => {
  const x = billerById(params.id) ?? fail(404, 'not_found', 'Biller not found');
  const main = validate(x, body.fields);
  const existing = state.get().accounts.find((a) => a.billerId === x.id && (a.fields[x.fields[0]!.key] ?? '').toUpperCase() === main);
  if (existing) fail(409, 'already_added', `You have already saved this ${x.shortName} account.`, { accountId: existing.id });
  if (x.mode === 'recharge') {
    const h = hash(x.id + main);
    return { customerName: 'AARAV KAPOOR', consumer: consumerLabel(x, main), bill: null, balanceInr: 60 + (h % 840) };
  }
  return { customerName: 'AARAV KAPOOR', consumer: consumerLabel(x, main), bill: toBill(fakeBill(x, main)), balanceInr: null };
});

handle(bills.addAccount, ({ body }) => {
  const x = billerById(body.billerId) ?? fail(404, 'not_found', 'Biller not found');
  const main = validate(x, body.fields);
  const s = state.get();
  const existing = s.accounts.find((a) => a.billerId === x.id && (a.fields[x.fields[0]!.key] ?? '').toUpperCase() === main);
  if (existing) fail(409, 'already_added', `You have already saved this ${x.shortName} account.`, { accountId: existing.id });
  let id = x.id.replace(/-mumbai$/, '');
  for (let n = 2; s.accounts.some((a) => a.id === id); n++) id = `${x.id}-${n}`;
  const h = hash(x.id + main);
  const rec: AccountRec = {
    id,
    billerId: x.id,
    nickname: body.nickname?.trim() || null,
    fields: Object.fromEntries(Object.entries(body.fields).map(([k, v]) => [k, v.replace(/\s+/g, '').toUpperCase()])),
    consumer: consumerLabel(x, main),
    customerName: 'AARAV KAPOOR',
    bill: x.mode === 'fetch' ? fakeBill(x, main) : null,
    balanceInr: x.mode === 'recharge' ? 60 + (h % 840) : null,
    lowBalanceInr: x.category === 'fastag' ? 300 : x.category === 'dth' ? 150 : null,
    autopay: null,
    nextBillOn: null,
    addedAt: nowIso(),
  };
  state.update((st) => {
    st.accounts.push(rec);
  });
  return accountView(rec);
});

const TOLLS = [
  { id: 'tl_1', plaza: 'Khalapur toll plaza · Mumbai–Pune Expressway', amountInr: 320, at: isoIn(-3, 8, 42) },
  { id: 'tl_2', plaza: 'Talegaon toll plaza · Mumbai–Pune Expressway', amountInr: 120, at: isoIn(-3, 9, 31) },
  { id: 'tl_3', plaza: 'Bandra–Worli Sea Link', amountInr: 100, at: isoIn(-6, 19, 4) },
  { id: 'tl_4', plaza: 'Vashi toll plaza · Sion–Panvel Highway', amountInr: 45, at: isoIn(-9, 11, 15) },
  { id: 'tl_5', plaza: 'Bandra–Worli Sea Link', amountInr: 100, at: isoIn(-12, 21, 48) },
];

handle(bills.account, ({ params }) => {
  const s = state.get();
  let view: bills.BillAccount;
  const rec = s.accounts.find((a) => a.id === params.id);
  if (rec) view = accountView(rec);
  else {
    const c = cardBills().find((x) => x.accountId === params.id);
    if (!c) fail(404, 'not_found', 'We could not find this biller. It may have been removed.');
    view = cardAccountView(c);
  }
  const history = s.receipts.filter((r) => r.accountId === params.id).slice(0, 12);
  const usage = history
    .filter((r) => r.period)
    .slice(0, view.bill ? 5 : 6)
    .reverse()
    .map((r) => ({ month: r.period!.split(' ')[0]!.split('–').pop()!, amountInr: r.amountInr }));
  if (view.bill && view.mode === 'fetch' && view.category !== 'credit-card') usage.push({ month: view.bill.period.split(' ')[0]!, amountInr: view.bill.amountInr });
  return { ...view, history, usage: view.category === 'credit-card' ? [] : usage, tolls: view.category === 'fastag' ? TOLLS : [] };
});

handle(bills.removeAccount, ({ params }) => {
  state.update((s) => {
    s.accounts = s.accounts.filter((a) => a.id !== params.id);
  });
  return { ok: true as const };
});

handle(bills.updateAutopay, ({ params, body }) => {
  const exists = state.get().accounts.some((a) => a.id === params.id);
  if (!exists) fail(404, 'not_found', 'Biller not found');
  if (body.payFrom !== 'points' && body.enabled && !body.cardId) fail(422, 'card_required', 'Pick a card for autopay');
  const s = state.update((st) => {
    const a = st.accounts.find((x) => x.id === params.id)!;
    a.autopay = body.enabled || a.autopay ? { ...body } : null;
  });
  return accountView(s.accounts.find((a) => a.id === params.id)!);
});

handle(bills.createDraft, ({ body }) => {
  const rec = state.get().accounts.find((a) => a.id === body.accountId) ?? fail(404, 'not_found', 'Biller not found');
  const biller = billerById(rec.billerId)!;
  let amount = Math.round(body.amountInr);
  if (biller.mode === 'recharge') {
    if (amount < 100 || amount > 10000) fail(422, 'amount_out_of_range', 'Recharge between ₹100 and ₹10,000');
  } else {
    if (!rec.bill) fail(409, 'already_paid', 'This bill is already paid. Nothing is due right now.');
    if (rec.bill.partialAllowed) {
      if (amount < 100 || amount > rec.bill.amountInr) fail(422, 'amount_out_of_range', `Pay between ₹100 and ${'₹' + rec.bill.amountInr.toLocaleString('en-IN')}`);
    } else amount = rec.bill.amountInr;
  }
  const d: DraftRec = {
    id: newId('bd'),
    kind: 'bill',
    accountId: rec.id,
    cardId: null,
    title: `${biller.shortName} ${biller.mode === 'recharge' ? 'recharge' : 'bill'}`,
    amountInr: amount,
    totalPoints: inrToPoints(amount),
    expiresAt: isoIn(0, new Date().getHours() + 1, new Date().getMinutes()),
  };
  state.update((s) => {
    s.drafts[d.id] = d;
  });
  return { id: d.id, kind: d.kind, accountId: d.accountId, title: d.title, amountInr: d.amountInr, totalPoints: d.totalPoints, expiresAt: d.expiresAt };
});

handle(bills.cardBills, () => cardBills());

handle(bills.createCardDraft, ({ body }) => {
  const c = cardBills().find((x) => x.cardId === body.cardId) ?? fail(404, 'not_found', 'Card not found');
  if (c.totalDueInr <= 0) fail(409, 'nothing_due', 'Nothing is due on this card right now.');
  const amount = Math.round(body.amountInr);
  if (amount < 100 || amount > c.totalDueInr) fail(422, 'amount_out_of_range', `Pay between ₹100 and ₹${c.totalDueInr.toLocaleString('en-IN')}`);
  const d: DraftRec = {
    id: newId('cd'),
    kind: 'card_bill',
    accountId: c.accountId,
    cardId: c.cardId,
    title: `${c.name} bill`,
    amountInr: amount,
    totalPoints: inrToPoints(amount),
    expiresAt: isoIn(0, new Date().getHours() + 1, new Date().getMinutes()),
  };
  state.update((s) => {
    s.drafts[d.id] = d;
  });
  return { id: d.id, kind: d.kind, accountId: d.accountId, title: d.title, amountInr: d.amountInr, totalPoints: d.totalPoints, expiresAt: d.expiresAt };
});

handle(bills.payments, ({ query }) => {
  const all = state.get().receipts;
  let items = all;
  if (query.category) items = items.filter((r) => r.category === query.category);
  if (query.q) {
    const q = query.q.trim().toLowerCase();
    items = items.filter((r) => `${r.billerName} ${r.categoryName} ${r.consumer} ${r.bbpsRef}`.toLowerCase().includes(q));
  }
  const year = String(new Date().getFullYear());
  const thisYear = all.filter((r) => r.paidAt.startsWith(year));
  const cats = ORDER.map((id) => ({ id, name: CATEGORY[id].name, count: all.filter((r) => r.category === id).length })).filter((c) => c.count > 0);
  return {
    ...paginate(items, query.cursor, query.limit),
    totals: { paidInr: thisYear.reduce((a, r) => a + r.amountInr, 0), pointsUsed: thisYear.reduce((a, r) => a + r.paid.points, 0), earnedPoints: thisYear.reduce((a, r) => a + r.earnedPoints, 0) },
    categories: cats,
  };
});

handle(bills.receipt, ({ params }) => receiptOrFail(params.id));

/* ------------------------------------------------------------------ checkout fulfilment */

function fulfil(refId: string, intent: { split: { points: number; inr: number; cardId?: string } }) {
  const d = state.get().drafts[refId] ?? fail(409, 'draft_expired', 'This payment expired. Start again.');
  const cardId = intent.split.inr > 0 ? (intent.split.cardId ?? 'card_burgundy') : null;
  const card = cards.find((c) => c.id === cardId);
  // Card bills paid from the savings account don't earn; utility bills earn at the card's rate.
  const earned = intent.split.inr > 0 && d.kind !== 'card_bill' ? earnFor(cardId ?? undefined, intent.split.inr) : 0;
  const via = intent.split.inr === 0 ? 'EDGE REWARD Points' : intent.split.points > 0 ? `Points + ${shortCard(card ?? BURGUNDY)}` : shortCard(card ?? BURGUNDY);
  const id = newId('bp');

  let receipt: Receipt;
  if (d.kind === 'card_bill') {
    const c = cardBills().find((x) => x.cardId === d.cardId) ?? fail(404, 'not_found', 'Card not found');
    receipt = {
      id,
      kind: 'card_bill',
      accountId: c.accountId,
      billerName: `${c.name}`,
      category: 'credit-card',
      categoryName: 'Credit card',
      logo: null,
      icon: 'credit-card',
      consumer: `Card •••• ${c.last4}`,
      customerName: customer.name.toUpperCase(),
      period: fmtDayMonth(c.statementOn),
      amountInr: d.amountInr,
      paid: { points: intent.split.points, inr: intent.split.inr, cardLast4: card?.last4 ?? null },
      via,
      earnedPoints: earned,
      bbpsRef: bbpsRef(),
      txnId: txnId(),
      paidAt: nowIso(),
      status: { code: 'paid', label: 'Paid', tone: 'success' },
      autopay: false,
    };
    state.update((s) => {
      s.cards[c.cardId] = { paidInr: (s.cards[c.cardId]?.paidInr ?? 0) + d.amountInr };
      s.receipts.unshift(receipt);
      delete s.drafts[refId];
    });
  } else {
    const rec = state.get().accounts.find((a) => a.id === d.accountId) ?? fail(404, 'not_found', 'Biller not found');
    const biller = billerById(rec.billerId)!;
    receipt = {
      id,
      kind: 'bill',
      accountId: rec.id,
      billerName: biller.shortName,
      category: biller.category,
      categoryName: CATEGORY[biller.category].name,
      logo: biller.logo,
      icon: biller.icon,
      consumer: rec.consumer,
      customerName: rec.customerName,
      period: rec.bill?.period ?? null,
      amountInr: d.amountInr,
      paid: { points: intent.split.points, inr: intent.split.inr, cardLast4: card?.last4 ?? null },
      via,
      earnedPoints: earned,
      bbpsRef: bbpsRef(),
      txnId: txnId(),
      paidAt: nowIso(),
      status: { code: 'paid', label: 'Paid', tone: 'success' },
      autopay: false,
    };
    state.update((s) => {
      const a = s.accounts.find((x) => x.id === rec.id)!;
      if (biller.mode === 'recharge') a.balanceInr = (a.balanceInr ?? 0) + d.amountInr;
      else if (a.bill) {
        const left = a.bill.partialAllowed ? a.bill.amountInr - d.amountInr : 0;
        if (left > 0) a.bill.amountInr = left;
        else {
          a.nextBillOn = addDays(a.bill.billDate, 30);
          a.bill = null;
        }
      }
      s.receipts.unshift(receipt);
      delete s.drafts[refId];
    });
  }

  const href = `/bills/receipts/${id}`;
  const what = d.title;
  if (earned > 0) earnPoints(earned, { category: 'bills', title: what, subtitle: `Earned on ₹${intent.split.inr.toLocaleString('en-IN')} paid by card`, ref: { kind: d.kind, id, href } });
  recordOrder({
    id,
    kind: d.kind,
    title: what,
    subtitle: `${receipt.categoryName} · ${receipt.consumer}`,
    image: receipt.logo,
    status: { code: 'paid', label: 'Paid', tone: 'success' },
    paid: { points: intent.split.points, inr: intent.split.inr },
    createdAt: receipt.paidAt,
    href,
  });
  notify({
    kind: 'bill',
    title: `${what} paid`,
    body: `₹${d.amountInr.toLocaleString('en-IN')} · BBPS ref ${receipt.bbpsRef}${earned > 0 ? ` · You earned ${earned} points` : ''}`,
    href,
    image: receipt.logo,
  });
  return { orderId: id, href: `${href}?new=1`, title: what };
}
onPaid('bill', (refId, intent) => fulfil(refId, intent));
onPaid('card_bill', (refId, intent) => fulfil(refId, intent));

/* ------------------------------------------------------------------ cross-journey providers */

provide('home.bills', (): HomeFeed['bills'] => {
  const accounts = allAccounts();
  const open = accounts.filter((a) => a.status === 'due' || a.status === 'overdue' || a.status === 'autopay' || a.status === 'low');
  const items = open
    .map((a) => ({
      id: a.id,
      name: a.category === 'credit-card' ? 'Credit card' : CATEGORY[a.category].short,
      sub: a.category === 'credit-card' ? `${a.billerName.replace(' Credit Card', '')} ${a.consumer.replace('Card ', '')}` : a.billerName,
      icon: a.icon,
      amountInr: a.bill?.amountInr ?? a.balanceInr ?? 0,
      dueOn: a.bill?.dueOn ?? todayIso(),
      state: (a.status === 'low' ? 'low' : a.status === 'autopay' ? 'autopay' : 'due') as 'due' | 'autopay' | 'low',
      href: a.category === 'credit-card' ? a.href : `/bills/${a.id}`,
    }))
    .slice(0, 6);
  const dueTotalInr = open.filter((a) => a.bill && a.bill.dueInDays <= 30).reduce((s, a) => s + a.bill!.amountInr, 0);
  return { dueTotalInr, items };
});

provide('search.bills', (q: string): SearchHit[] => {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const hits: SearchHit[] = [];
  for (const a of allAccounts()) {
    const hay = `${a.billerName} ${a.nickname ?? ''} ${a.categoryName} ${a.consumer} bill`.toLowerCase();
    if (!hay.includes(t)) continue;
    const sub = a.bill ? `₹${a.bill.amountInr.toLocaleString('en-IN')} due ${fmtDayMonth(a.bill.dueOn)}` : a.status === 'low' ? `Low balance ₹${a.balanceInr}` : 'Paid · nothing due';
    hits.push({ id: `bill-${a.id}`, type: 'bill', title: a.billerName, subtitle: `${a.categoryName} · ${sub}`, image: a.logo, href: a.href, price: a.bill ? { points: inrToPoints(a.bill.amountInr), inr: a.bill.amountInr } : null });
  }
  for (const id of ORDER) {
    const c = CATEGORY[id];
    if (`${c.name} ${c.short} bill pay`.toLowerCase().includes(t)) hits.push({ id: `bill-cat-${id}`, type: 'bill', title: `Pay ${c.name.toLowerCase()} bills`, subtitle: `${BILLERS.filter((x) => x.category === id).length} billers on Bharat BillPay`, image: null, href: id === 'credit-card' ? '/bills/card' : `/bills/c/${id}`, price: null });
  }
  for (const x of BILLERS) {
    if (hits.length > 12) break;
    if (!`${x.name} ${x.shortName}`.toLowerCase().includes(t)) continue;
    if (hits.some((h) => h.title === x.shortName)) continue;
    hits.push({ id: `biller-${x.id}`, type: 'bill', title: x.name, subtitle: `${CATEGORY[x.category].name} · Add biller`, image: x.logo, href: x.href, price: null });
  }
  if (/(bill|bbps|recharge|utility)/.test(t) && !hits.some((h) => h.href === '/bills')) hits.unshift({ id: 'bill-home', type: 'bill', title: 'Bill Pay', subtitle: 'Pay bills with points or card on Bharat BillPay', image: null, href: '/bills', price: null });
  return hits;
});
