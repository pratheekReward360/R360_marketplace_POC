import { z } from 'zod';
import { endpoint } from '../endpoint';
import { Badge, Cursor, Href, Id, ISODateTime, Ok, page, Points, Price, Status } from './common';

/**
 * AHA! — the EDGE REWARDS agent.
 *
 * Built so a real LLM agent can sit behind it. The model never talks to the UI directly: it calls tools
 * (wallet, flights, hotels, vouchers, bills, subscriptions, trips, miles…) and the agent runtime turns what
 * happened into a stream of typed events. The UI only renders events, so every price, date and link the
 * customer sees comes from a tool result, not from free text.
 *
 * ── One turn ─────────────────────────────────────────────────────────────────────────────────────────
 *   POST /aha/conversations/{id}/messages   (Accept: text/event-stream)
 *   body  { text }                          a customer message, or
 *         { action: { id, decision } }      the answer to a `confirm` action shown earlier
 *
 *   data: {"type":"start","messageId":"msg_…","conversationId":"aha_…","title":"Goa trip for two"}
 *   data: {"type":"status","step":{"id":"flights","label":"Searching 214 flights on Travel EDGE","state":"running",…}}
 *   data: {"type":"status","step":{"id":"flights","state":"done","detail":"IndiGo 6E 5102 · non-stop",…}}
 *   data: {"type":"text","delta":"Here's a 3-night plan "}
 *   data: {"type":"card","card":{"type":"plan",…}}
 *   data: {"type":"suggestions","suggestions":["Find a cheaper stay","Make it 4 nights"]}
 *   data: {"type":"done","finishReason":"complete","durationMs":5120}
 *
 * ── Rules the back end must keep ────────────────────────────────────────────────────────────────────
 *  1. Every turn starts with `start` and ends with exactly one `done`. Nothing is sent after `done`.
 *  2. `status` events carry the whole step each time; the client upserts by `step.id`
 *     (running → done | failed). Labels are customer-facing ("Searching 214 flights on Travel EDGE").
 *  3. `text` events are deltas; the client appends them to the current text block. A text block ends when a
 *     non-text event (card, actions…) arrives; the next `text` starts a new block.
 *  4. AHA! never moves money from the chat. Spending happens on the app's own screens (checkout, OTP),
 *     reached through `link` actions with everything prefilled, or through a `confirm` action whose `href`
 *     opens that screen after the customer has seen exactly what will happen.
 *  5. Things AHA! does by itself (set an alert, move a cab, turn on auto check-in) are only allowed inside the
 *     customer's `Settings` (permissions + limits). Anything else is a `confirm` action; the decision comes
 *     back as `{ action: { id, decision } }` and the next turn shows a `receipt` card of what was done.
 *  6. Errors before the stream opens use the normal JSON error envelope (404 `not_found`, 409 `turn_in_progress`,
 *     429 `rate_limited`). Errors after it opens are an `error` event followed by `done` (finishReason `error`).
 *  7. The customer can stop a turn by closing the connection. The back end must persist the partial message
 *     with status `stopped`; `getConversation` returns what was shown.
 *  8. Send `: ping` comments every 15 s so proxies keep the connection open.
 */

const T = 'AHA';

// ───────────────────────── Building blocks ─────────────────────────

/** One thing the agent is doing (a tool call, in customer words). */
export const Step = z
  .object({
    id: Id.meta({ description: 'Stable within a turn; later events for the same id replace the step' }),
    label: z.string().meta({ example: 'Searching 214 flights on Travel EDGE' }),
    state: z.enum(['running', 'done', 'failed', 'skipped']),
    detail: z.string().nullable().meta({ description: 'Short result once done, e.g. "IndiGo 6E 5102 · 11,600 pts"' }),
    tool: z.string().nullable().meta({ description: 'Internal tool name, for support and analytics (not shown)', example: 'flights.search' }),
    durationMs: z.number().int().nullable(),
  })
  .meta({ id: 'AhaStep' });
export type Step = z.infer<typeof Step>;

const ActionBase = {
  id: Id.meta({ description: 'Opaque. For confirm actions it identifies the pending tool call on the server.' }),
  label: z.string().meta({ description: 'Verb first, never truncated by the UI', example: 'Book flights' }),
  style: z.enum(['primary', 'secondary', 'quiet']),
  icon: z.string().nullable().meta({ description: 'Icon name (plane, hotel, gift, bell, card…)' }),
};

/** Opens an app screen with everything prefilled. The customer finishes (pays, confirms OTP) there. */
export const LinkAction = z
  .object({
    ...ActionBase,
    kind: z.literal('link'),
    href: Href.meta({ example: '/travel/flights?from=BOM&to=GOI&date=2026-10-24&ret=2026-10-27&pax=2' }),
    prefilled: z.array(z.string()).meta({ description: 'What was filled in for the customer, shown as a hint', example: ['Dates', '2 travellers'] }),
  })
  .meta({ id: 'AhaLinkAction' });

/**
 * Asks before doing something. The UI shows `confirm` in a sheet.
 *  - With `href`: after "yes" the client opens that screen (e.g. the transfer page, which asks for the OTP).
 *  - Without `href`: after "yes" the client sends `{ action: { id, decision: 'confirm' } }` and AHA! does it.
 */
export const ConfirmAction = z
  .object({
    ...ActionBase,
    kind: z.literal('confirm'),
    confirm: z.object({
      title: z.string().meta({ example: 'Transfer 10,000 EDGE Miles to KrisFlyer?' }),
      body: z.string(),
      lines: z.array(z.object({ label: z.string(), value: z.string() })),
      total: Price.nullable(),
      cta: z.string().meta({ example: 'Continue to transfer' }),
      cancel: z.string().meta({ example: 'Not now' }),
      note: z.string().nullable().meta({ description: 'Small print, e.g. limits that apply' }),
      irreversible: z.boolean().meta({ description: 'Shows a "can’t be undone" warning' }),
    }),
    href: Href.nullable(),
  })
  .meta({ id: 'AhaConfirmAction' });

/** Sends a ready-made follow-up as if the customer typed it. */
export const PromptAction = z
  .object({ ...ActionBase, kind: z.literal('prompt'), prompt: z.string() })
  .meta({ id: 'AhaPromptAction' });

export const Action = z.discriminatedUnion('kind', [LinkAction, ConfirmAction, PromptAction]).meta({ id: 'AhaAction' });
export type Action = z.infer<typeof Action>;

/** Visual for a row: a real brand logo, a photo or an icon name (exactly one is usually set). */
const Visual = {
  logo: z.string().nullable().meta({ description: 'Square brand logo URL (/EdgeRewards3.0/assets/logos/*.svg or a wordmark)' }),
  image: z.string().nullable().meta({ description: 'Photo URL' }),
  icon: z.string().nullable().meta({ description: 'Icon name when there is no logo or photo' }),
};

// ───────────────────────── Cards ─────────────────────────

const CardBase = {
  id: Id,
  eyebrow: z.string().meta({ example: 'Trip plan' }),
  title: z.string(),
  subtitle: z.string().nullable(),
  actions: z.array(Action),
};

export const PlanItem = z
  .object({
    id: Id,
    kind: z.enum(['flight', 'hotel', 'experience', 'transfer', 'voucher', 'bill', 'subscription', 'delivery', 'note']),
    title: z.string().meta({ example: 'IndiGo 6E 5102' }),
    lines: z.array(z.string()).meta({ description: 'One fact per line (no "·" chains that wrap badly)', example: ['Non-stop · BOM 07:05 → GOI 08:20', 'Back Tue 27 Oct · GOI 21:10 → BOM 22:25'] }),
    ...Visual,
    price: Price.nullable(),
    amount: z.string().nullable().meta({ description: 'Non-points amount, e.g. "20,000 KrisFlyer miles"' }),
    href: Href.nullable(),
    badge: Badge.nullable(),
  })
  .meta({ id: 'AhaPlanItem' });
export type PlanItem = z.infer<typeof PlanItem>;

/** A proposal made of several items with one total (trip, gift, transfer…). Nothing is booked yet. */
export const PlanCard = z
  .object({
    ...CardBase,
    type: z.literal('plan'),
    image: z.string().nullable().meta({ description: 'Hero photo' }),
    items: z.array(PlanItem),
    total: Price,
    budget: Points.nullable().meta({ description: 'The limit the customer asked for, if any' }),
    pay: z
      .object({
        points: Points,
        inr: z.number().nonnegative(),
        balanceAfter: Points,
        note: z.string().nullable(),
      })
      .meta({ description: 'Suggested split (points + card). The customer can change it at checkout.' }),
    highlights: z.array(z.string()).meta({ example: ['Zero convenience fee', 'Free cancellation until 20 Oct'] }),
  })
  .meta({ id: 'AhaPlanCard' });

/** Ranked choices (best use of points, subscriptions audit, ways to use expiring points…). */
export const OptionsCard = z
  .object({
    ...CardBase,
    type: z.literal('options'),
    metric: z.string().meta({ description: 'What `value` measures', example: 'Value per point' }),
    options: z.array(
      z.object({
        id: Id,
        rank: z.number().int().min(1),
        title: z.string(),
        subtitle: z.string().nullable(),
        ...Visual,
        value: z.string().meta({ example: '₹0.65 / pt' }),
        score: z.number().min(0).max(1).nullable().meta({ description: 'Bar length, 0..1' }),
        note: z.string().nullable(),
        tone: z.enum(['brand', 'success', 'warning', 'neutral']),
        badge: Badge.nullable(),
        price: Price.nullable(),
        href: Href.nullable(),
      }),
    ),
  })
  .meta({ id: 'AhaOptionsCard' });

/** Side-by-side columns (stays, payment splits, transfer amounts). */
export const ComparisonCard = z
  .object({
    ...CardBase,
    type: z.literal('comparison'),
    columns: z.array(
      z.object({
        id: Id,
        title: z.string(),
        subtitle: z.string().nullable(),
        ...Visual,
        recommended: z.boolean(),
        note: z.string().nullable().meta({ description: 'Short difference vs the current choice, e.g. "41,500 pts less than Cliffside"' }),
        href: Href.nullable(),
        cta: z.string().nullable().meta({ description: 'Label for the column link' }),
      }),
    ),
    rows: z.array(z.object({ label: z.string(), values: z.array(z.string()).meta({ description: 'One per column' }) })),
    footnote: z.string().nullable(),
  })
  .meta({ id: 'AhaComparisonCard' });

/** What AHA! just did on its own (after a confirm, or inside the customer's permissions). */
export const ReceiptCard = z
  .object({
    ...CardBase,
    type: z.literal('receipt'),
    status: Status,
    lines: z.array(z.object({ label: z.string(), value: z.string() })),
    total: Price.nullable(),
    reference: z.string().nullable(),
    at: ISODateTime,
  })
  .meta({ id: 'AhaReceiptCard' });

/** Live status of a trip (flight or stay). */
export const StatusCard = z
  .object({
    ...CardBase,
    type: z.literal('status'),
    ...Visual,
    status: Status,
    route: z
      .object({
        from: z.object({ code: z.string(), city: z.string(), time: z.string(), note: z.string().nullable() }),
        to: z.object({ code: z.string(), city: z.string(), time: z.string(), note: z.string().nullable() }),
        duration: z.string().nullable(),
      })
      .nullable(),
    facts: z.array(z.object({ label: z.string(), value: z.string() })),
    timeline: z.array(z.object({ title: z.string(), sub: z.string().nullable(), state: z.enum(['done', 'current', 'todo']) })),
  })
  .meta({ id: 'AhaStatusCard' });

export const Card = z.discriminatedUnion('type', [PlanCard, OptionsCard, ComparisonCard, ReceiptCard, StatusCard]).meta({ id: 'AhaCard' });
export type Card = z.infer<typeof Card>;
export type PlanCard = z.infer<typeof PlanCard>;
export type OptionsCard = z.infer<typeof OptionsCard>;
export type ComparisonCard = z.infer<typeof ComparisonCard>;
export type ReceiptCard = z.infer<typeof ReceiptCard>;
export type StatusCard = z.infer<typeof StatusCard>;

/** Short reference to something AHA! now watches (shown inline: "Now watching · Goa fares"). */
export const WatchRef = z.object({ id: Id, title: z.string(), href: Href }).meta({ id: 'AhaWatchRef' });

// ───────────────────────── Stream events ─────────────────────────

export const Event = z
  .discriminatedUnion('type', [
    z.object({
      type: z.literal('start'),
      conversationId: Id,
      messageId: Id,
      title: z.string().nullable().meta({ description: 'Conversation title, sent on the first turn' }),
    }),
    z.object({ type: z.literal('status'), step: Step }),
    z.object({ type: z.literal('text'), delta: z.string() }),
    z.object({ type: z.literal('card'), card: Card }),
    z.object({ type: z.literal('actions'), actions: z.array(Action) }),
    z.object({ type: z.literal('suggestions'), suggestions: z.array(z.string()).max(6).meta({ description: 'Follow-up chips, short (≤ 40 chars)' }) }),
    z.object({ type: z.literal('watch'), item: WatchRef }),
    z.object({ type: z.literal('error'), code: z.string(), message: z.string(), retryable: z.boolean() }),
    z.object({
      type: z.literal('done'),
      finishReason: z.enum(['complete', 'needs_confirmation', 'error']),
      durationMs: z.number().int(),
    }),
  ])
  .meta({ id: 'AhaEvent', description: 'One server-sent event of an AHA! turn' });
export type Event = z.infer<typeof Event>;

// ───────────────────────── Messages and conversations ─────────────────────────

/** Persisted shape of a message: the events of a turn folded into parts (see `reduceEvent`). */
export const Part = z
  .discriminatedUnion('type', [
    z.object({ type: z.literal('text'), text: z.string() }),
    z.object({ type: z.literal('steps'), steps: z.array(Step) }),
    z.object({ type: z.literal('card'), card: Card }),
    z.object({ type: z.literal('actions'), actions: z.array(Action) }),
    z.object({ type: z.literal('watch'), item: WatchRef }),
  ])
  .meta({ id: 'AhaPart' });
export type Part = z.infer<typeof Part>;

export const Message = z
  .object({
    id: Id,
    role: z.enum(['user', 'assistant']),
    createdAt: ISODateTime,
    parts: z.array(Part),
    status: z.enum(['streaming', 'complete', 'needs_confirmation', 'stopped', 'error']),
    suggestions: z.array(z.string()),
    error: z.object({ code: z.string(), message: z.string(), retryable: z.boolean() }).nullable(),
    durationMs: z.number().int().nullable(),
    /** On user messages that answered a confirm action. */
    decision: z.object({ actionId: Id, decision: z.enum(['confirm', 'decline']) }).nullable(),
  })
  .meta({ id: 'AhaMessage' });
export type Message = z.infer<typeof Message>;

export const Topic = z.enum(['travel', 'points', 'transfer', 'bills', 'gifts', 'subscriptions', 'trips', 'general']).meta({ id: 'AhaTopic' });
export type Topic = z.infer<typeof Topic>;

export const ConversationSummary = z
  .object({
    id: Id,
    title: z.string(),
    topic: Topic,
    preview: z.string().meta({ description: 'Start of the last AHA! reply' }),
    messageCount: z.number().int(),
    createdAt: ISODateTime,
    updatedAt: ISODateTime,
  })
  .meta({ id: 'AhaConversationSummary' });
export type ConversationSummary = z.infer<typeof ConversationSummary>;

export const Conversation = ConversationSummary.omit({ preview: true, messageCount: true })
  .extend({ messages: z.array(Message) })
  .meta({ id: 'AhaConversation' });
export type Conversation = z.infer<typeof Conversation>;

// ───────────────────────── Watching ─────────────────────────

export const WatchItem = z
  .object({
    id: Id,
    kind: z.enum(['trip', 'renewal', 'expiring_points', 'price_alert', 'bill']),
    title: z.string().meta({ example: 'IndiGo 6E 2131 · Mumbai → Delhi' }),
    subtitle: z.string(),
    rule: z.string().meta({ description: 'What AHA! will do, in plain words', example: 'If it’s delayed, move my cab and tell me' }),
    ...Visual,
    status: Status,
    href: Href,
    since: ISODateTime,
    paused: z.boolean(),
  })
  .meta({ id: 'AhaWatchItem' });
export type WatchItem = z.infer<typeof WatchItem>;

export const WatchAlert = z
  .object({
    id: Id,
    watchId: Id.nullable(),
    at: ISODateTime,
    kind: z.enum(['acted', 'heads_up', 'needs_you']),
    title: z.string(),
    body: z.string(),
    did: z.array(z.object({ at: ISODateTime, text: z.string() })).meta({ description: 'What AHA! did, in order' }),
    ...Visual,
    href: Href.nullable(),
    cta: z.string().nullable(),
    overnight: z.boolean().meta({ description: 'Happened during quiet hours ("while you slept")' }),
  })
  .meta({ id: 'AhaWatchAlert' });
export type WatchAlert = z.infer<typeof WatchAlert>;

// ───────────────────────── Settings ─────────────────────────

export const Rule = z
  .object({
    id: Id,
    group: z.enum(['travel', 'points', 'bills', 'safety']),
    title: z.string(),
    body: z.string(),
    enabled: z.boolean(),
    locked: z.boolean().meta({ description: 'Cannot be changed by the customer (shown with a lock)' }),
  })
  .meta({ id: 'AhaRule' });
export type Rule = z.infer<typeof Rule>;

export const Settings = z
  .object({
    /** What AHA! may do on its own. */
    permissions: z.array(Rule),
    limits: z.object({
      perActionPoints: Points.meta({ description: 'Most AHA! may spend in one action without asking. 0 = always ask.' }),
      monthlyPoints: Points.meta({ description: 'Most AHA! may spend on its own in a calendar month' }),
      usedThisMonth: Points.meta({ description: 'Read-only' }),
    }),
    /** Always ask first, regardless of limits. */
    confirmations: z.array(Rule),
    quietHours: z.object({ enabled: z.boolean(), from: z.string().meta({ example: '22:00' }), to: z.string().meta({ example: '07:00' }) }),
    memory: z.object({
      enabled: z.boolean(),
      facts: z.array(z.object({ id: Id, text: z.string() })).meta({ description: 'What AHA! remembers about the customer' }),
    }),
  })
  .meta({ id: 'AhaSettings' });
export type Settings = z.infer<typeof Settings>;

export const Starter = z
  .object({ id: Id, title: z.string(), sub: z.string(), prompt: z.string(), icon: z.string() })
  .meta({ id: 'AhaStarter' });
export type Starter = z.infer<typeof Starter>;

// ───────────────────────── Endpoints ─────────────────────────

export const starters = endpoint({
  id: 'aha.starters',
  method: 'GET',
  path: '/aha/starters',
  tag: T,
  summary: 'Greeting and personalised prompt starters for an empty chat',
  response: z.object({ greeting: z.string(), starters: z.array(Starter) }),
});

export const listConversations = endpoint({
  id: 'aha.conversations.list',
  method: 'GET',
  path: '/aha/conversations',
  tag: T,
  summary: 'Past conversations, newest first',
  description: 'Conversations with no messages are not listed.',
  query: Cursor.extend({ q: z.string().optional().meta({ description: 'Search titles and messages' }) }),
  response: page(ConversationSummary),
});

export const getConversation = endpoint({
  id: 'aha.conversations.get',
  method: 'GET',
  path: '/aha/conversations/{id}',
  tag: T,
  summary: 'One conversation with all its messages',
  description: 'Errors: 404 `not_found`.',
  params: z.object({ id: Id }),
  response: Conversation,
});

export const createConversation = endpoint({
  id: 'aha.conversations.create',
  method: 'POST',
  path: '/aha/conversations',
  tag: T,
  summary: 'Start a new conversation',
  description: 'Send the first message with `aha.send`. `context.page` tells AHA! which screen the customer came from.',
  body: z.object({ context: z.object({ page: Href.optional() }).optional() }),
  response: Conversation,
});

export const deleteConversation = endpoint({
  id: 'aha.conversations.delete',
  method: 'DELETE',
  path: '/aha/conversations/{id}',
  tag: T,
  summary: 'Delete a conversation',
  params: z.object({ id: Id }),
  response: Ok,
});

export const send = endpoint({
  id: 'aha.send',
  method: 'POST',
  path: '/aha/conversations/{id}/messages',
  tag: T,
  summary: 'Send a message (or a confirm decision) and stream AHA!’s reply',
  description:
    'Server-sent events; each `data:` line is one `AhaEvent`. Send exactly one of `text` or `action`. ' +
    '`retryOf` re-runs a failed turn (the failed message is replaced). Closing the connection stops the turn. ' +
    'Errors (before the stream opens): 404 `not_found`, 409 `turn_in_progress`, 409 `action_expired`, 429 `rate_limited`.',
  params: z.object({ id: Id }),
  body: z
    .object({
      text: z.string().trim().min(1).max(2000).optional(),
      action: z.object({ id: Id, decision: z.enum(['confirm', 'decline']), label: z.string().meta({ description: 'Button label, echoed in the transcript' }) }).optional(),
      retryOf: Id.optional().meta({ description: 'Message id of the failed reply being retried' }),
      context: z.object({ page: Href.optional(), timezone: z.string().optional() }).optional(),
    })
    .refine((b) => !!b.text !== !!b.action, { message: 'Send either text or action' }),
  response: Event,
  stream: true,
});

export const listWatch = endpoint({
  id: 'aha.watch.list',
  method: 'GET',
  path: '/aha/watch',
  tag: T,
  summary: 'What AHA! is watching, and the alerts log',
  response: z.object({
    items: z.array(WatchItem),
    alerts: z.array(WatchAlert).meta({ description: 'Newest first' }),
    stats: z.object({
      watching: z.number().int().meta({ description: 'Items not paused' }),
      acted: z.number().int().meta({ description: 'Alerts in the log where AHA! acted on its own' }),
      alerts: z.number().int().meta({ description: 'Alerts in the log' }),
    }),
  }),
});

export const updateWatch = endpoint({
  id: 'aha.watch.update',
  method: 'PATCH',
  path: '/aha/watch/{id}',
  tag: T,
  summary: 'Pause or resume watching something',
  params: z.object({ id: Id }),
  body: z.object({ paused: z.boolean() }),
  response: WatchItem,
});

export const deleteWatch = endpoint({
  id: 'aha.watch.delete',
  method: 'DELETE',
  path: '/aha/watch/{id}',
  tag: T,
  summary: 'Stop watching something',
  params: z.object({ id: Id }),
  response: Ok,
});

export const getSettings = endpoint({ id: 'aha.settings.get', method: 'GET', path: '/aha/settings', tag: T, summary: 'What AHA! may do on its own', response: Settings });

export const updateSettings = endpoint({
  id: 'aha.settings.update',
  method: 'PUT',
  path: '/aha/settings',
  tag: T,
  summary: 'Update permissions, limits, confirmations, quiet hours and memory',
  description: 'Send the whole object. Locked rules and `limits.usedThisMonth` are ignored. Errors: 422 `invalid_limits` when the per-action limit is above the monthly cap.',
  body: Settings,
  response: Settings,
});

// ───────────────────────── Folding events into a message ─────────────────────────

/** An empty assistant message, ready to receive events. */
export const emptyReply = (id: string, createdAt: string): Message => ({
  id,
  role: 'assistant',
  createdAt,
  parts: [],
  status: 'streaming',
  suggestions: [],
  error: null,
  durationMs: null,
  decision: null,
});

/**
 * Applies one stream event to a message (pure). The client and the back end use the same rules, so a
 * conversation reloaded from `getConversation` looks exactly like the one that streamed.
 */
export function reduceEvent(m: Message, e: Event): Message {
  switch (e.type) {
    case 'start':
      return { ...m, id: e.messageId };
    case 'status': {
      const parts = [...m.parts];
      const i = parts.findIndex((p) => p.type === 'steps');
      if (i < 0) return { ...m, parts: [...parts, { type: 'steps', steps: [e.step] }] };
      const p = parts[i] as Extract<Part, { type: 'steps' }>;
      const j = p.steps.findIndex((s) => s.id === e.step.id);
      const steps = j < 0 ? [...p.steps, e.step] : p.steps.map((s, k) => (k === j ? e.step : s));
      parts[i] = { type: 'steps', steps };
      return { ...m, parts };
    }
    case 'text': {
      const last = m.parts[m.parts.length - 1];
      if (last?.type === 'text') return { ...m, parts: [...m.parts.slice(0, -1), { type: 'text', text: last.text + e.delta }] };
      return { ...m, parts: [...m.parts, { type: 'text', text: e.delta.replace(/^\s+/, '') }] };
    }
    case 'card':
      return { ...m, parts: [...m.parts, { type: 'card', card: e.card }] };
    case 'actions':
      return { ...m, parts: [...m.parts, { type: 'actions', actions: e.actions }] };
    case 'watch':
      return { ...m, parts: [...m.parts, { type: 'watch', item: e.item }] };
    case 'suggestions':
      return { ...m, suggestions: e.suggestions };
    case 'error':
      return { ...m, status: 'error', error: { code: e.code, message: e.message, retryable: e.retryable } };
    case 'done':
      return { ...m, status: e.finishReason === 'error' ? 'error' : e.finishReason === 'needs_confirmation' ? 'needs_confirmation' : 'complete', durationMs: e.durationMs };
  }
}
