import { help, type OrderKind, type SearchHit } from '@edge/api';
import { fail, handle } from '../runtime';
import { slice } from '../slice';
import { provide } from '../providers';
import { isoIn } from '../util';
import { ordersSlice } from '../shared/orders';

type Faq = help.Faq;
type Ticket = help.Ticket;
type IssueType = help.IssueType;

// ---------------------------------------------------------------------------
// Topics and FAQs (CMS content in the real system)
// ---------------------------------------------------------------------------

const TOPICS: Omit<help.HelpTopic, 'faqCount'>[] = [
  { id: 'points', title: 'Points and miles', sub: 'Earning, expiry, history', icon: 'sparkles' },
  { id: 'travel', title: 'Flights and hotels', sub: 'Bookings, changes, refunds', icon: 'plane' },
  { id: 'store', title: 'Reward Store orders', sub: 'Delivery, returns, damage', icon: 'package' },
  { id: 'vouchers', title: 'Gift vouchers', sub: 'Codes, PINs, validity', icon: 'gift' },
  { id: 'deals', title: 'Grab Deals', sub: 'Cashback and 5X tracking', icon: 'tag' },
  { id: 'bills', title: 'Bill Pay', sub: 'BBPS, card bills, autopay', icon: 'receipt' },
  { id: 'transfers', title: 'Transfers to partners', sub: 'Airline and hotel miles', icon: 'transfer' },
  { id: 'payments', title: 'Payments and refunds', sub: 'Points + Pay, card part, OTP', icon: 'credit-card' },
  { id: 'account', title: 'Account and security', sub: 'Sign in, profile, addresses', icon: 'shield' },
];

const f = (topicId: string, id: string, q: string, a: string, links: Faq['links'] = []): Faq => ({ id, topicId, q, a, links });

const FAQS: Faq[] = [
  // points
  f('points', 'points-value', 'How much is one EDGE REWARD Point worth?', 'Each EDGE REWARD Point is worth ₹0.20 when you redeem it on EDGE REWARDS. So 5,000 points are worth ₹1,000.\n\nThe value is the same for flights, hotels, products, vouchers and bill payments.', [{ label: 'See my points', href: '/points' }]),
  f('points', 'points-when', 'When are points credited for my card spends?', 'Points for card spends are credited within 3 working days after the transaction settles. Monthly bonus points are credited after your statement is generated.\n\nTravel EDGE bookings paid by card earn 10X points, credited 7 days after travel.', [{ label: 'Points history', href: '/points/history' }]),
  f('points', 'points-expiry', 'Do my points expire?', 'Points are valid for 3 years from the month they were earned. Points that expire soonest are always used first.\n\nWe remind you 90, 30 and 7 days before any points expire.', [{ label: 'Expiring points', href: '/points/expiring' }]),
  f('points', 'points-missing', 'My points are missing. What should I do?', 'First check Points history and filter by "Earned". Points for a booking or Grab Deals purchase can take up to 60 days for some partners.\n\nIf they are still missing after that, raise a request and pick the order. We will check with the partner.', [{ label: 'Raise a request', href: '/help/contact' }]),
  f('points', 'points-tier', 'How do Burgundy milestones work?', 'Spend ₹4 lakh on your Burgundy Credit Card in a calendar year and get 10,000 bonus points. Your progress updates after each statement.', [{ label: 'Your tier', href: '/points/tier' }]),

  // travel
  f('travel', 'travel-fee', 'Is there a convenience fee on Travel EDGE?', 'No. Flights and hotels on Travel EDGE have zero convenience fee, whether you pay with points, card or both.'),
  f('travel', 'travel-cancel', 'How do I cancel a flight or hotel?', 'Open My trips, pick the booking and tap Cancel. You will see the refund before you confirm.\n\nPoints come back to your balance at once. The card part is refunded to the same card in 5–7 working days.', [{ label: 'My trips', href: '/trips' }]),
  f('travel', 'travel-change', 'Can I change the date of my flight?', 'Yes, for most fares. Open the booking in My trips and tap Change date. You pay only the fare difference and the airline change fee.'),
  f('travel', 'travel-name', 'I made a mistake in a traveller name', 'Airlines allow small corrections (up to 3 letters) for free. Raise a request with the booking and the correct name as on the ID.', [{ label: 'Raise a request', href: '/help/contact' }]),
  f('travel', 'travel-checkin', 'Where do I find my e-ticket and web check-in?', 'Open My trips and pick the booking. The e-ticket, PNR and the airline’s web check-in link are on the trip page.'),

  // store
  f('store', 'store-delivery', 'When will my Reward Store order arrive?', 'Most orders arrive in 5–7 working days. You can see the delivery date and live tracking in My orders.', [{ label: 'My orders', href: '/orders' }]),
  f('store', 'store-damaged', 'My product arrived damaged', 'Sorry about that. Raise a request within 7 days of delivery and add a short description. We will arrange a free pickup and a replacement or refund.', [{ label: 'Raise a request', href: '/help/contact' }]),
  f('store', 'store-return', 'Can I return a product?', 'Products can be returned within 7 days of delivery if they are unused and in the original box. Points are refunded once the pickup is done.'),
  f('store', 'store-cancel', 'Can I cancel an order?', 'You can cancel until the order is shipped. Open the order in My orders and tap Cancel. Points come back at once.'),

  // vouchers
  f('vouchers', 'vouchers-where', 'Where are my voucher codes?', 'Every voucher you buy is in My vouchers with its code and PIN. We also send them by SMS and email.', [{ label: 'My vouchers', href: '/vouchers/wallet' }]),
  f('vouchers', 'vouchers-notworking', 'My voucher code is not working', 'Check the voucher is used on the right website or store and has not expired. Some brands need the PIN too.\n\nIf it still does not work, raise a request with the voucher order. We will check with the brand and replace it if needed.', [{ label: 'Raise a request', href: '/help/contact' }]),
  f('vouchers', 'vouchers-refund', 'Can I cancel a gift voucher?', 'Gift vouchers are delivered instantly, so they cannot be cancelled or refunded once issued.'),
  f('vouchers', 'vouchers-validity', 'How long are vouchers valid?', 'Validity depends on the brand, usually 6 to 12 months. You can see the expiry date on each voucher in My vouchers.'),

  // deals
  f('deals', 'deals-how', 'How does Grab Deals work?', 'Pick a deal, tap through to the brand and pay with your Axis Bank card. Choose cashback or 5X EDGE REWARD Points before you go.', [{ label: 'Grab Deals', href: '/deals' }]),
  f('deals', 'deals-tracking', 'When will my cashback or 5X points show up?', 'Your purchase shows as Tracked within 72 hours. It is confirmed after the return window (usually 30–45 days) and credited after that.', [{ label: 'Deal tracker', href: '/deals/tracker' }]),
  f('deals', 'deals-missing', 'My purchase was not tracked', 'Tracking needs cookies on, and the purchase must be made in the same session. If it is missing after 72 hours, raise a request with the order number from the brand.'),

  // bills
  f('bills', 'bills-cardbill', 'Can I pay my credit card bill with points?', 'Yes. Go to Bill Pay → Card bill, pick your card and choose how many points to use. The rest can be paid by another card.', [{ label: 'Pay card bill', href: '/bills/card' }]),
  f('bills', 'bills-reflect', 'My bill payment is not showing with the biller', 'BBPS payments usually reflect within 1 working day, sometimes up to 3. Keep the BBPS reference from your receipt.'),
  f('bills', 'bills-autopay', 'How does autopay work?', 'Turn on autopay for a biller, set a maximum amount and choose points or card. We pay on the due date and notify you.'),

  // transfers
  f('transfers', 'transfers-time', 'How long does a points transfer take?', 'Most partners credit miles within 48 hours. Some take up to 7 working days. You can track each transfer.', [{ label: 'Transfer history', href: '/miles/transfers' }]),
  f('transfers', 'transfers-name', 'Why did my membership link fail?', 'The last name on your partner account must match your Axis Bank name. Update it with the partner, then try again.'),
  f('transfers', 'transfers-reverse', 'Can I reverse a transfer?', 'No. Once miles are sent to a partner they cannot be moved back.'),

  // payments
  f('payments', 'payments-split', 'What is Points + Pay?', 'Pay part with points and the rest with your Axis Bank card. Slide to choose the split on any checkout.'),
  f('payments', 'payments-otp', 'Why am I asked for an OTP?', 'For your safety we ask for an OTP when you redeem 50,000 points or more, and your bank asks for one on every card payment.'),
  f('payments', 'payments-refund', 'When do I get my refund?', 'Points are refunded at once. The card part is refunded to the same card in 5–7 working days.'),
  f('payments', 'payments-failed', 'My payment failed but money was deducted', 'If a payment fails, any amount taken is reversed automatically within 5 working days. If it is not, raise a request with the order.', [{ label: 'Raise a request', href: '/help/contact' }]),

  // account
  f('account', 'account-signin', 'I am not getting the sign-in OTP', 'The OTP goes to the mobile number registered with Axis Bank. Wait 30 seconds and tap Resend. If your number has changed, update it in the Axis Mobile app or at a branch.'),
  f('account', 'account-profile', 'How do I change my name, mobile or email?', 'Your profile comes from Axis Bank. Update it in the Axis Mobile app, internet banking or at a branch, and it will show here within a day.', [{ label: 'My profile', href: '/account/profile' }]),
  f('account', 'account-addresses', 'How do I add a delivery address?', 'Go to My account → Addresses and tap Add address. You can set one address as the default.', [{ label: 'Addresses', href: '/account/addresses' }]),
  f('account', 'account-session', 'Why was I signed out?', 'For your security we sign you out after 10 minutes without activity. Sign in again with your mobile number and OTP.'),
];

const topicWithCount = (t: (typeof TOPICS)[number]): help.HelpTopic => ({ ...t, faqCount: FAQS.filter((x) => x.topicId === t.id).length });

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹ ]/g, ' ');
function faqMatches(q: string) {
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return FAQS.map((x) => {
    const hay = norm(`${x.q} ${x.a}`);
    const title = norm(x.q);
    let score = 0;
    for (const w of words) {
      if (title.includes(w)) score += 3;
      else if (hay.includes(w)) score += 1;
      else return { x, score: 0 };
    }
    return { x, score };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.x);
}

// ---------------------------------------------------------------------------
// Issue types
// ---------------------------------------------------------------------------

const ISSUE: Record<IssueType, string> = {
  not_received: 'Not received yet',
  delayed: 'Taking longer than promised',
  damaged: 'Arrived damaged',
  wrong_item: 'Wrong item received',
  cancel_refund: 'Cancel or refund',
  points_missing: 'Points not credited',
  code_not_working: 'Code is not working',
  payment: 'Payment issue',
  booking_change: 'Change my booking',
  other: 'Something else',
};
const HINT: Partial<Record<IssueType, string>> = {
  not_received: 'Tell us when it was due.',
  delayed: 'We will chase it with the partner.',
  damaged: 'We arrange a free pickup and replacement.',
  wrong_item: 'Tell us what you received.',
  cancel_refund: 'Points come back at once.',
  points_missing: 'We check with the partner.',
  code_not_working: 'Tell us where you tried it.',
  payment: 'Charged twice, failed, or deducted.',
  booking_change: 'Dates, names or travellers.',
  other: 'Anything else about this.',
};
const BY_KIND: Record<OrderKind | 'none', IssueType[]> = {
  store: ['not_received', 'delayed', 'damaged', 'wrong_item', 'cancel_refund', 'other'],
  voucher: ['code_not_working', 'not_received', 'payment', 'other'],
  flight: ['booking_change', 'cancel_refund', 'points_missing', 'payment', 'other'],
  hotel: ['booking_change', 'cancel_refund', 'points_missing', 'payment', 'other'],
  experience: ['booking_change', 'cancel_refund', 'payment', 'other'],
  bill: ['delayed', 'payment', 'cancel_refund', 'other'],
  card_bill: ['delayed', 'payment', 'other'],
  transfer: ['delayed', 'points_missing', 'other'],
  subscription: ['payment', 'cancel_refund', 'other'],
  none: ['points_missing', 'payment', 'other'],
};

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------

interface StoredTicket {
  id: string;
  subject: string;
  issue: IssueType;
  orderId: string | null;
  order: help.TicketSummary['order'];
  createdAt: string;
  resolveBy: string;
  resolvedAt: string | null;
  partner: string;
  messages: help.Ticket['messages'];
}

const AGENT = 'Neha · EDGE REWARDS care';

const seed = (): StoredTicket[] => [
  {
    id: 'SR4819275',
    subject: "Domino's e-voucher · Code is not working",
    issue: 'code_not_working',
    orderId: 'vo_DOM1',
    order: { id: 'vo_DOM1', kind: 'voucher', title: "Domino's e-voucher", image: '/EdgeRewards3.0/assets/vouchers/dominos.png', href: '/vouchers/orders/vo_DOM1' },
    createdAt: isoIn(-8, 21, 4),
    resolveBy: isoIn(-6, 21, 4),
    resolvedAt: isoIn(-7, 15, 20),
    partner: "Domino's",
    messages: [
      { id: 'm1', from: 'customer', name: 'You', body: 'The code says invalid at checkout on the Domino’s app. I tried twice.', at: isoIn(-8, 21, 4) },
      { id: 'm2', from: 'agent', name: AGENT, body: 'Hi Aarav, sorry about this. We have asked Domino’s to check the code and will update you within 48 hours.', at: isoIn(-8, 21, 30) },
      { id: 'm3', from: 'agent', name: AGENT, body: 'Domino’s has re-activated the code. It works on the app and website now. Enjoy your order!', at: isoIn(-7, 15, 20) },
    ],
  },
  {
    id: 'SR4807113',
    subject: 'Milton Aura Thermosteel Bottle · Arrived damaged',
    issue: 'damaged',
    orderId: 'ord_MLT1',
    order: { id: 'ord_MLT1', kind: 'store', title: 'Milton Aura Thermosteel Bottle 750 ml', image: '/EdgeRewards3.0/assets/products/milton_bottle.png', href: '/orders/ord_MLT1' },
    createdAt: isoIn(-27, 10, 15),
    resolveBy: isoIn(-24, 10, 15),
    resolvedAt: isoIn(-24, 17, 0),
    partner: 'the courier',
    messages: [
      { id: 'm1', from: 'customer', name: 'You', body: 'The lid of the bottle was cracked when it arrived. The box was dented too.', at: isoIn(-27, 10, 15) },
      { id: 'm2', from: 'agent', name: AGENT, body: 'Sorry, Aarav. We have booked a free pickup for tomorrow and a replacement will ship the same day.', at: isoIn(-27, 11, 2) },
      { id: 'm3', from: 'agent', name: AGENT, body: 'Your replacement was delivered today. We are closing this request. Thanks for your patience.', at: isoIn(-24, 17, 0) },
    ],
  },
];

const tickets = slice<StoredTicket[]>('help.tickets', seed);
const feedback = slice<Record<string, boolean>>('help.feedback', () => ({}));

const PARTNER: Record<OrderKind, string> = {
  store: 'the courier',
  voucher: 'the brand',
  flight: 'the airline',
  hotel: 'the hotel',
  experience: 'the organiser',
  bill: 'the biller',
  card_bill: 'Axis Bank cards',
  transfer: 'the partner programme',
  subscription: 'the provider',
};
const SLA_HOURS: Record<OrderKind | 'none', number> = { store: 72, voucher: 48, flight: 48, hotel: 48, experience: 48, bill: 48, card_bill: 24, transfer: 72, subscription: 48, none: 24 };

const STATUS = {
  open: { code: 'open', label: 'Open', tone: 'brand' as const },
  progress: { code: 'in_progress', label: 'In progress', tone: 'brand' as const },
  resolved: { code: 'resolved', label: 'Resolved', tone: 'success' as const },
};

/** Same format as the app shows everywhere else: "Sat, 10 Oct, 11:09" (24-hour). */
const fmtWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function view(t: StoredTicket): Ticket {
  const now = Date.now();
  const created = new Date(t.createdAt).getTime();
  const resolved = t.resolvedAt && new Date(t.resolvedAt).getTime() <= now ? t.resolvedAt : null;
  const assignedAt = new Date(created + 60_000).toISOString();
  const assigned = resolved || now >= created + 60_000;
  const messages = t.messages.filter((m) => new Date(m.at).getTime() <= now);
  const status = resolved ? STATUS.resolved : assigned ? STATUS.progress : STATUS.open;
  const timeline: Ticket['timeline'] = [
    { title: 'Request raised', sub: null, at: t.createdAt, state: 'done' },
    { title: 'Assigned to EDGE REWARDS care', sub: assigned ? 'Neha is looking into it' : 'Usually within a minute', at: assigned ? assignedAt : null, state: assigned ? 'done' : 'current' },
    { title: `Checking with ${t.partner}`, sub: resolved ? null : assigned ? 'We will update you here and by SMS' : null, at: assigned ? assignedAt : null, state: resolved ? 'done' : assigned ? 'current' : 'todo' },
    { title: 'Resolved', sub: resolved ? null : `Promised by ${fmtWhen(t.resolveBy)}`, at: resolved, state: resolved ? 'done' : 'todo' },
  ];
  const last = messages[messages.length - 1]?.at ?? t.createdAt;
  return {
    id: t.id,
    subject: t.subject,
    issue: t.issue,
    status,
    createdAt: t.createdAt,
    updatedAt: resolved && resolved > last ? resolved : last,
    order: t.order,
    resolveBy: t.resolveBy,
    timeline,
    messages,
  };
}

const summary = (t: Ticket): help.TicketSummary => ({ id: t.id, subject: t.subject, issue: t.issue, status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt, order: t.order });

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

handle(help.home, () => ({
  topics: TOPICS.map(topicWithCount),
  popular: ['points-missing', 'travel-cancel', 'vouchers-notworking', 'store-damaged', 'bills-cardbill', 'payments-refund'].map((id) => FAQS.find((x) => x.id === id)!),
  contact: { phone: '1860 419 5555', phoneHours: '24 × 7, toll free for Burgundy members', email: 'edge.rewards@axisbank.com', responseTime: 'Requests are answered within 24 hours' },
}));

handle(help.topic, ({ params }) => {
  const t = TOPICS.find((x) => x.id === params.id) ?? fail(404, 'not_found', 'Help topic not found');
  return {
    topic: topicWithCount(t),
    faqs: FAQS.filter((x) => x.topicId === t.id),
    related: TOPICS.filter((x) => x.id !== t.id)
      .slice(0, 4)
      .map(topicWithCount),
  };
});

handle(help.searchFaqs, ({ query }) => ({ q: query.q, faqs: faqMatches(query.q).slice(0, 8) }));

handle(help.faqFeedback, ({ params, body }) => {
  if (!FAQS.some((x) => x.id === params.id)) fail(404, 'not_found', 'FAQ not found');
  feedback.update((m) => {
    m[params.id] = body.helpful;
  });
  return { ok: true as const };
});

handle(help.issueTypes, ({ query }) => BY_KIND[query.kind ?? 'none'].map((id) => ({ id, label: ISSUE[id], hint: HINT[id] ?? '' })));

handle(help.listTickets, () => tickets.get().map(view).map(summary).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

handle(help.getTicket, ({ params }) => {
  const t = tickets.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'We could not find that request');
  return view(t);
});

handle(help.createTicket, ({ body }) => {
  const order = body.orderId ? (ordersSlice.get().find((o) => o.id === body.orderId) ?? fail(404, 'order_not_found', 'That order is not in your account')) : null;
  const open = tickets.get().find((t) => t.orderId === (body.orderId ?? null) && t.issue === body.issue && !t.resolvedAt);
  if (open && body.orderId) fail(409, 'duplicate', 'You already have an open request for this. We have added nothing new.', { id: open.id });
  const kind = order?.kind ?? 'none';
  const now = Date.now();
  const iso = (ms: number) => new Date(now + ms).toISOString();
  const id = `SR${String(4820000 + Math.floor(Math.random() * 89999)).padStart(7, '0')}`;
  const stored: StoredTicket = {
    id,
    subject: order ? `${order.title} · ${ISSUE[body.issue]}` : ISSUE[body.issue],
    issue: body.issue,
    orderId: order?.id ?? null,
    order: order ? { id: order.id, kind: order.kind, title: order.title, image: order.image, href: order.href } : null,
    createdAt: iso(0),
    resolveBy: iso(SLA_HOURS[kind] * 3600_000),
    resolvedAt: null,
    partner: order ? PARTNER[order.kind] : 'our team',
    messages: [
      { id: 'm1', from: 'customer', name: 'You', body: body.message, at: iso(0) },
      {
        id: 'm2',
        from: 'agent',
        name: AGENT,
        body: `Hi Aarav, thanks for telling us. I have picked this up and will ${body.contactBy === 'email' ? 'email' : 'call'} you if I need anything. You can follow every step here.`,
        at: iso(45_000),
      },
    ],
  };
  tickets.update((l) => {
    l.unshift(stored);
  });
  return view(stored);
});

handle(help.replyTicket, ({ params, body }) => {
  const t = tickets.get().find((x) => x.id === params.id) ?? fail(404, 'not_found', 'We could not find that request');
  if (t.resolvedAt && new Date(t.resolvedAt).getTime() <= Date.now()) fail(409, 'closed', 'This request is resolved. Raise a new one if you still need help.');
  const now = Date.now();
  let out: StoredTicket | undefined;
  tickets.update((l) => {
    const x = l.find((y) => y.id === params.id)!;
    const n = x.messages.length;
    x.messages.push({ id: `m${n + 1}`, from: 'customer', name: 'You', body: body.body, at: new Date(now).toISOString() });
    x.messages.push({ id: `m${n + 2}`, from: 'agent', name: AGENT, body: 'Thanks, Aarav. I have added this to your request.', at: new Date(now + 30_000).toISOString() });
    out = x;
  });
  return view(out!);
});

// ---------------------------------------------------------------------------
// Search: help topics and FAQs
// ---------------------------------------------------------------------------

provide('search.help', (q: string): SearchHit[] => {
  const needle = norm(q).trim();
  if (!needle) return [];
  const topics = TOPICS.filter((t) => norm(`${t.title} ${t.sub}`).includes(needle)).map<SearchHit>((t) => ({
    id: `help-topic-${t.id}`,
    type: 'help',
    title: t.title,
    subtitle: `Help topic · ${t.sub}`,
    image: null,
    href: `/help/${t.id}`,
    price: null,
  }));
  const faqs = faqMatches(q)
    .slice(0, 6)
    .map<SearchHit>((x) => ({ id: `help-faq-${x.id}`, type: 'help', title: x.q, subtitle: `Help · ${TOPICS.find((t) => t.id === x.topicId)?.title ?? ''}`, image: null, href: `/help/${x.topicId}?faq=${x.id}`, price: null }));
  return [...topics, ...faqs];
});
