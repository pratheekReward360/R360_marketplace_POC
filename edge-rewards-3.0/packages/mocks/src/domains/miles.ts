// miles mock back end — Points/Miles Transfer: partners, OTP-confirmed transfers and their live status.
import { miles, type SearchHit } from '@edge/api';
import { fmtNum } from '@edge/core';
import { fail, handle } from '../runtime';
import { newId, newRef, nowIso, slice } from '../slice';
import { provide } from '../providers';
import { isoIn, logo, paginate, unsplash } from '../util';
import { customer, membershipsSlice } from '../shared/account';
import { notify } from '../shared/notifications';
import { recordOrder, updateOrder } from '../shared/orders';
import { spendMiles, walletSlice } from '../shared/wallet';

type Partner = miles.Partner;

const one2two = { edge: 1, partner: 2 };

const PARTNERS: Partner[] = [
  {
    id: 'krisflyer', name: 'Singapore Airlines', programme: 'KrisFlyer', kind: 'airline', logo: logo('singapore-airlines'), image: unsplash('1525625293386-3f8f99389edd', 1400),
    unit: 'KrisFlyer miles', ratio: one2two, alliance: 'Star Alliance', eta: 'Usually within 24 hours',
    about: 'Fly Singapore Airlines and Star Alliance partners to 1,000+ destinations.',
    sweetSpot: 'Mumbai → Singapore one way in Economy from 15,500 KrisFlyer miles',
    memberNumber: { label: 'KrisFlyer membership number', placeholder: 'e.g. 8812345678', hint: '10 digits, on your KrisFlyer card or app' },
  },
  {
    id: 'air-india-maharaja', name: 'Air India', programme: 'Maharaja Club', kind: 'airline', logo: logo('air-india'), image: unsplash('1488085061387-422e29b40080', 1400),
    unit: 'Maharaja Points', ratio: one2two, alliance: 'Star Alliance', eta: 'Usually within 48 hours',
    about: "Air India's loyalty programme, with Star Alliance partners worldwide.",
    sweetSpot: 'Delhi → London in Economy from 33,000 Maharaja Points',
    memberNumber: { label: 'Maharaja Club membership number', placeholder: 'e.g. 1023456789', hint: '10 digits, on your Air India profile' },
  },
  {
    id: 'indigo-bluchip', name: 'IndiGo', programme: 'BluChip', kind: 'airline', logo: logo('indigo'), image: unsplash('1436491865332-7a61a109cc05', 1400),
    unit: 'BluChips', ratio: one2two, alliance: null, eta: 'Usually within 24 hours',
    about: "Use BluChips for flights on India's largest airline.",
    sweetSpot: 'Mumbai → Goa one way from 3,500 BluChips',
    memberNumber: { label: 'BluChip membership number', placeholder: 'e.g. 6E40012345', hint: 'Starts with 6E, on your IndiGo profile' },
  },
  {
    id: 'etihad-guest', name: 'Etihad Airways', programme: 'Etihad Guest', kind: 'airline', logo: logo('etihad'), image: unsplash('1512453979798-5ea266f8880c', 1400),
    unit: 'Etihad Guest miles', ratio: one2two, alliance: null, eta: 'Within 3 working days',
    about: 'Fly Etihad from 11 Indian cities to Abu Dhabi and beyond.',
    sweetSpot: 'Mumbai → Abu Dhabi one way from 12,500 Etihad Guest miles',
    memberNumber: { label: 'Etihad Guest number', placeholder: 'e.g. 100123456789', hint: '12 digits, on your Etihad Guest card' },
  },
  {
    id: 'flying-blue', name: 'Air France KLM', programme: 'Flying Blue', kind: 'airline', logo: logo('air-france'), image: unsplash('1502602898657-3e91760cbb34', 1400),
    unit: 'Flying Blue miles', ratio: one2two, alliance: 'SkyTeam', eta: 'Within 3 working days',
    about: 'Air France, KLM and SkyTeam partners to Europe and the Americas.',
    sweetSpot: 'Promo Rewards to Paris from 20,000 Flying Blue miles one way',
    memberNumber: { label: 'Flying Blue number', placeholder: 'e.g. 2001234567', hint: '10 digits, on your Flying Blue card' },
  },
  {
    id: 'marriott-bonvoy', name: 'Marriott', programme: 'Bonvoy', kind: 'hotel', logo: logo('marriott'), image: unsplash('1566073771259-6a8506099945', 1400),
    unit: 'Bonvoy points', ratio: one2two, alliance: null, eta: 'Within 3 working days',
    about: '30+ hotel brands, from Courtyard to The Ritz-Carlton.',
    sweetSpot: 'A free night at a Category 3 hotel from 17,500 Bonvoy points',
    memberNumber: { label: 'Marriott Bonvoy number', placeholder: 'e.g. 123456789', hint: '9 digits, on your Bonvoy app' },
  },
  {
    id: 'hilton-honors', name: 'Hilton', programme: 'Honors', kind: 'hotel', logo: logo('hilton'), image: unsplash('1542314831-068cd1dbfeeb', 1400),
    unit: 'Hilton Honors points', ratio: one2two, alliance: null, eta: 'Within 3 working days',
    about: 'Hilton, Conrad and Waldorf Astoria hotels worldwide.',
    sweetSpot: 'Reward nights in India from 10,000 Hilton Honors points',
    memberNumber: { label: 'Hilton Honors number', placeholder: 'e.g. 1234567890', hint: '10 digits, on your Hilton Honors app' },
  },
];

/** Partner reference prefixes (airline / programme codes), so every transfer to a partner reads the same way. */
const REF_CODE: Record<string, string> = { krisflyer: 'SQ', 'air-india-maharaja': 'AI', 'indigo-bluchip': '6E', 'etihad-guest': 'EY', 'flying-blue': 'AF', 'marriott-bonvoy': 'MB', 'hilton-honors': 'HH' };

const MIN_MILES = 1000;
const YEARLY_CAP = 120000;
const OTP_TTL = 180;
const OTP_RESEND = 30;
/** Demo timings: a real transfer takes hours; here it moves on while you watch. */
const SEND_AFTER_MS = 6_000;
const CREDIT_AFTER_MS = 18_000;

interface TransferRec {
  id: string;
  partnerId: string;
  miles: number;
  memberNumber: string;
  nameOnAccount: string;
  state: 'requires_otp' | 'confirmed';
  createdAt: string;
  otpSentAt: string;
  confirmedAt: string | null;
  sentAt?: string;
  creditedAt?: string;
  partnerRef: string;
  creditedNotified: boolean;
}

const transfersSlice = slice<TransferRec[]>('miles.transfers', () => [
  {
    id: 'tr_SQ1',
    partnerId: 'krisflyer',
    miles: 5000,
    memberNumber: '•••• 6614',
    nameOnAccount: customer.name,
    state: 'confirmed',
    createdAt: isoIn(-63, 12, 0),
    otpSentAt: isoIn(-63, 12, 0),
    confirmedAt: isoIn(-63, 12, 0),
    sentAt: isoIn(-63, 14, 30),
    creditedAt: isoIn(-62, 9, 10),
    partnerRef: 'SQ-48XK21',
    creditedNotified: true,
  },
]);

const partnerOf = (id: string) => PARTNERS.find((p) => p.id === id);
const getPartner = (id: string) => partnerOf(id) ?? fail(404, 'not_found', 'We could not find that transfer partner.');
const out = (p: Partner, m: number) => Math.floor((m * p.ratio.partner) / p.ratio.edge);
const ms = (iso: string) => new Date(iso).getTime();

function limits(): miles.Limits {
  const year = new Date().getFullYear();
  const used = transfersSlice
    .get()
    .filter((t) => t.state === 'confirmed' && new Date(t.confirmedAt!).getFullYear() === year)
    .reduce((a, t) => a + t.miles, 0);
  return { minMiles: MIN_MILES, yearlyCap: YEARLY_CAP, usedThisYear: used };
}

function times(t: TransferRec) {
  const c = t.confirmedAt ? ms(t.confirmedAt) : null;
  const sent = t.sentAt ?? (c !== null ? new Date(c + SEND_AFTER_MS).toISOString() : null);
  const credited = t.creditedAt ?? (c !== null ? new Date(c + CREDIT_AFTER_MS).toISOString() : null);
  const now = Date.now();
  return { sent: sent && ms(sent) <= now ? sent : null, credited: credited && ms(credited) <= now ? credited : null };
}

function toTransfer(t: TransferRec): miles.Transfer {
  const p = getPartner(t.partnerId);
  const pm = out(p, t.miles);
  const { sent, credited } = times(t);
  const state: miles.Transfer['state'] = t.state === 'requires_otp' ? 'requires_otp' : credited ? 'credited' : sent ? 'sent_to_partner' : 'submitted';
  const status = {
    requires_otp: { code: 'requires_otp', label: 'Awaiting OTP', tone: 'neutral' as const },
    submitted: { code: 'submitted', label: 'Submitted', tone: 'brand' as const },
    sent_to_partner: { code: 'sent_to_partner', label: `Sent to ${p.programme}`, tone: 'brand' as const },
    credited: { code: 'credited', label: 'Credited', tone: 'success' as const },
    failed: { code: 'failed', label: 'Failed', tone: 'danger' as const },
  }[state];
  const elapsed = Math.floor((Date.now() - ms(t.otpSentAt)) / 1000);
  return {
    id: t.id,
    partner: { id: p.id, name: p.name, programme: p.programme, logo: p.logo, unit: p.unit, kind: p.kind },
    miles: t.miles,
    partnerMiles: pm,
    memberNumber: t.memberNumber,
    nameOnAccount: t.nameOnAccount,
    state,
    status,
    otp: t.state === 'requires_otp' ? { sentTo: customer.mobile, expiresInSec: Math.max(0, OTP_TTL - elapsed), resendInSec: Math.max(0, OTP_RESEND - elapsed) } : null,
    steps: [
      { stage: 'submitted', label: 'Submitted', note: `${fmtNum(t.miles)} EDGE Miles deducted`, at: t.confirmedAt },
      { stage: 'sent_to_partner', label: `Sent to ${p.programme}`, note: sent ? `Reference ${t.partnerRef}` : `We pass it to ${p.name}`, at: sent },
      { stage: 'credited', label: 'Credited', note: credited ? `${fmtNum(pm)} ${p.unit} in ${t.memberNumber}` : p.eta, at: credited },
    ],
    partnerRef: sent ? t.partnerRef : null,
    createdAt: t.createdAt,
    href: `/miles/transfers/${t.id}`,
  };
}

/** Moves transfers along and tells the customer when the partner credits them. */
function settle() {
  const due = transfersSlice.get().filter((t) => t.state === 'confirmed' && !t.creditedNotified && times(t).credited);
  if (!due.length) return;
  transfersSlice.update((l) => {
    l.forEach((t) => {
      if (due.some((d) => d.id === t.id)) t.creditedNotified = true;
    });
  });
  due.forEach((t) => {
    const p = getPartner(t.partnerId);
    updateOrder(t.id, { status: { code: 'credited', label: 'Credited', tone: 'success' } });
    notify({ kind: 'order', title: `${fmtNum(out(p, t.miles))} ${p.unit} credited`, body: `Your transfer to ${p.programme} ${t.memberNumber} is complete.`, href: `/miles/transfers/${t.id}`, image: p.logo });
  });
}

function confirmed() {
  settle();
  return transfersSlice
    .get()
    .filter((t) => t.state === 'confirmed')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(toTransfer);
}

// ---------- handlers ----------
handle(miles.overview, () => ({ partners: PARTNERS, limits: limits(), recent: confirmed().slice(0, 3) }));

handle(miles.getPartner, ({ params }) => ({ partner: getPartner(params.id), limits: limits() }));

handle(miles.createTransfer, ({ body }) => {
  const p = getPartner(body.partnerId);
  const m = membershipsSlice.get().find((x) => x.partnerId === p.id);
  if (!m) fail(409, 'not_linked', `Link your ${p.programme} membership first.`);
  const lim = limits();
  if (body.miles < lim.minMiles) fail(422, 'below_minimum', `The minimum transfer is ${fmtNum(lim.minMiles)} EDGE Miles.`);
  if (body.miles > walletSlice.get().miles) fail(402, 'insufficient_miles', `You have ${fmtNum(walletSlice.get().miles)} EDGE Miles.`);
  if (lim.usedThisYear + body.miles > lim.yearlyCap) fail(422, 'over_yearly_limit', `You can transfer ${fmtNum(lim.yearlyCap - lim.usedThisYear)} more EDGE Miles this year.`);
  const now = nowIso();
  const rec: TransferRec = {
    id: newId('tr'),
    partnerId: p.id,
    miles: body.miles,
    memberNumber: m.memberNumber,
    nameOnAccount: m.nameOnAccount,
    state: 'requires_otp',
    createdAt: now,
    otpSentAt: now,
    confirmedAt: null,
    partnerRef: `${REF_CODE[p.id] ?? p.programme.slice(0, 2).toUpperCase()}-${newRef(6)}`,
    creditedNotified: false,
  };
  transfersSlice.update((l) => {
    // keep only the latest unconfirmed draft per partner
    for (let i = l.length - 1; i >= 0; i--) if (l[i]!.state === 'requires_otp' && l[i]!.partnerId === p.id) l.splice(i, 1);
    l.unshift(rec);
  });
  return toTransfer(rec);
});

handle(miles.confirmTransfer, ({ params, body }) => {
  const t = transfersSlice.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'Transfer not found. Start again.');
  if (t.state === 'confirmed') fail(409, 'already_confirmed', 'This transfer is already confirmed.');
  if ((Date.now() - ms(t.otpSentAt)) / 1000 > OTP_TTL) fail(410, 'otp_expired', 'That OTP has expired. Send a new one.');
  if (body.otp === '000000') fail(401, 'otp_invalid', 'That OTP is not right. Check the SMS and try again.');
  const p = getPartner(t.partnerId);
  const pm = out(p, t.miles);
  spendMiles(t.miles, {
    category: 'miles',
    title: `Transfer to ${p.programme}`,
    subtitle: `${fmtNum(t.miles)} EDGE Miles → ${fmtNum(pm)} ${p.unit}`,
    ref: { kind: 'transfer', id: t.id, href: `/miles/transfers/${t.id}` },
  });
  const now = nowIso();
  transfersSlice.update((l) => {
    const x = l.find((y) => y.id === t.id)!;
    x.state = 'confirmed';
    x.confirmedAt = now;
    x.createdAt = now;
  });
  const done = toTransfer(transfersSlice.get().find((x) => x.id === t.id)!);
  recordOrder({
    id: t.id,
    kind: 'transfer',
    title: `Transfer to ${p.programme}`,
    subtitle: `${fmtNum(t.miles)} EDGE Miles → ${fmtNum(pm)} ${p.unit}`,
    image: p.logo,
    status: done.status,
    paid: { points: 0, inr: 0 },
    createdAt: now,
    href: `/miles/transfers/${t.id}?new=1`,
  });
  notify({ kind: 'order', title: `Transfer to ${p.programme} submitted`, body: `${fmtNum(pm)} ${p.unit} will reach ${t.memberNumber}. ${p.eta}.`, href: `/miles/transfers/${t.id}`, image: p.logo });
  return done;
});

handle(miles.resendOtp, ({ params }) => {
  const t = transfersSlice.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'Transfer not found. Start again.');
  if (t.state === 'confirmed') fail(409, 'already_confirmed', 'This transfer is already confirmed.');
  if ((Date.now() - ms(t.otpSentAt)) / 1000 < OTP_RESEND) fail(429, 'too_soon', 'Please wait a few seconds before asking again.');
  const next = transfersSlice.update((l) => {
    l.find((y) => y.id === t.id)!.otpSentAt = nowIso();
  });
  return toTransfer(next.find((y) => y.id === t.id)!);
});

handle(miles.getTransfer, ({ params }) => {
  settle();
  const t = transfersSlice.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'We could not find that transfer.');
  return toTransfer(t);
});

handle(miles.listTransfers, ({ query }) => {
  const all = confirmed();
  let items = all;
  if (query.state === 'credited') items = all.filter((t) => t.state === 'credited');
  if (query.state === 'in_progress') items = all.filter((t) => t.state !== 'credited');
  return { ...paginate(items, query.cursor, query.limit), totals: { miles: all.reduce((a, t) => a + t.miles, 0), count: all.length } };
});

// ---------- search ----------
provide('search.miles', (q: string): SearchHit[] => {
  const n = q.toLowerCase().trim();
  if (!n) return [];
  const hits: SearchHit[] = PARTNERS.filter((p) => `${p.name} ${p.programme} ${p.unit} ${p.kind}`.toLowerCase().includes(n)).map((p) => ({
    id: `miles-${p.id}`,
    type: 'transfer',
    title: `Transfer to ${p.programme}`,
    subtitle: `${p.name} · 1 EDGE Mile = ${p.ratio.partner} ${p.unit}`,
    image: p.logo,
    href: `/miles?partner=${p.id}`,
    price: null,
  }));
  if (/mile|transfer|airline|loyal/.test(n))
    hits.push({ id: 'miles-hub', type: 'page', title: 'Points/Miles Transfer', subtitle: `Move EDGE Miles to ${PARTNERS.length} airline and hotel partners`, image: null, href: '/miles', price: null });
  return hits;
});
