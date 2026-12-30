# AHA! — the EDGE REWARDS agent (SCREENS.md §12)

AHA! plans, compares and hands off into every journey. It always shows what it did (a live step checklist), puts
prices and links in typed cards (never in free text), and asks before anything is spent.

Owned files

| What | Where |
|---|---|
| Contract | `packages/api/src/contract/aha.ts` |
| Mock back end | `packages/mocks/src/domains/aha.ts` |
| UI | `apps/web/features/aha/*` |
| Routes | `apps/web/app/aha/{page, [id]/page, history/page, watch/page, settings/page}.tsx` |

## Routes

| # | Route | What's on it |
|---|---|---|
| 12.1 | `/aha` | New chat. Empty state with personalised prompt starters. `/aha?q=…` starts a conversation with that prompt (used by the home AHA! bar). Once the first message is sent the URL becomes `/aha/<id>` (via `history.replaceState`, no reload). |
| 12.2 | `/aha/[id]` | Resume a conversation (same chat UI). Unknown id → "We couldn't find that chat" + start new. |
| 12.3 | `/aha/history` | Past conversations grouped by day (Today, Yesterday, This week…), search, "AHA! is watching" rail. |
| 12.4 | `/aha/watch` | "AHA! is watching": the *while you slept* story (flight 40 min late → cab moved to 06:10, with a timed "What I did" list), tracked items with pause/resume, alerts log. |
| 12.5 | `/aha/settings` | What AHA! may do on its own, spend limits (per action + monthly cap), always-ask rules (some locked), quiet hours, what AHA! remembers (forget one / everything), and the rules read back "in plain words". |

All AHA! routes are *bare* (no site header / tab bar). AHA! brings its own chrome:

- **Web (≥1024):** Axis lockup + open EDGE REWARDS wordmark + AHA! orb/name, then New chat · History · Watching · Settings,
  the live points pill and a close button. The chat is two panes inside the page container: conversation on the left
  (~760px, starts at the top; user bubbles burgundy on the right, AHA! bubbles white on the left, never full width) and a
  **live panel** on the right, as tall as its content: the step checklist while AHA! works ("Working on it · step 3"),
  then the current card in full (plan, live *Pay your way* preview), "How AHA! got here", and arrows to step through
  earlier cards. The card's total and actions sit in a **sticky panel footer**, so the next step is always on screen at
  1440×900 and 1280×800. Before any card the panel shows your points, what's coming up (card bill, expiring points, next
  trip) and what AHA! is watching. In the chat a card shows as a compact reference ("Your plan · Goa for two · Show →").
- **Phone:** full-screen chat. Top bar: close, AHA! orb + "Your EDGE REWARDS agent" (tap for New chat / History /
  Watching / Settings), live points pill. Cards render inline at full width (out of the orb gutter), comparisons become
  one row per option, action buttons are full width and stacked (labels wrap, never truncate). Composer pinned to the
  bottom with mic; follow-up chips scroll sideways, fading at both edges. Sub-pages use the kit `phoneActions`.
- Entering uses the `nav-up` transition (header "Ask AHA!", tab bar orb, home AHA! bar). Sub-pages use
  `nav-forward` / `nav-back`.

States covered: empty (starters), loading (chat skeleton, list skeletons), thinking (typing dots), streaming (step
checklist spinner → tick, text with a caret, cards animate in), stopped ("You stopped this reply · Ask again"),
error ("That didn't work" + Try again; retry replaces the failed reply), confirmation pending (confirm sheet), action
done ("Watch fares: done"), conversation not found, empty history / search with no matches, nothing watched.

## Endpoints (`aha.*`, tag `AHA`)

| id | Method & path | Notes |
|---|---|---|
| `aha.starters` | `GET /aha/starters` | Greeting + 8 personalised starters (`{ id, title, sub, prompt, icon }`). |
| `aha.conversations.list` | `GET /aha/conversations?q&cursor&limit` | `page(ConversationSummary)`; empty conversations are not listed. |
| `aha.conversations.get` | `GET /aha/conversations/{id}` | `Conversation` with all `messages`. 404 `not_found`. |
| `aha.conversations.create` | `POST /aha/conversations` `{ context?: { page } }` | Empty conversation; first message goes through `aha.send`. |
| `aha.conversations.delete` | `DELETE /aha/conversations/{id}` | |
| **`aha.send`** | `POST /aha/conversations/{id}/messages` — **SSE** (`stream: true`) | Body: exactly one of `{ text }` or `{ action: { id, decision, label } }`; optional `retryOf`, `context`. Errors before the stream: 404 `not_found`, 409 `turn_in_progress`, 409 `action_expired`, 429 `rate_limited`. |
| `aha.watch.list` | `GET /aha/watch` | `{ items: WatchItem[], alerts: WatchAlert[], stats }`. |
| `aha.watch.update` | `PATCH /aha/watch/{id}` `{ paused }` | Pause / resume. |
| `aha.watch.delete` | `DELETE /aha/watch/{id}` | Stop watching. |
| `aha.settings.get` / `aha.settings.update` | `GET` / `PUT /aha/settings` | Send the whole object; locked rules and `limits.usedThisMonth` are ignored. 422 `invalid_limits`. |

## Event protocol (`aha.Event`, one JSON object per SSE `data:` line)

```
start        { conversationId, messageId, title|null }          always first
status       { step: { id, label, state: running|done|failed|skipped, detail|null, tool|null, durationMs|null } }
text         { delta }                                          append to the current text block
card         { card: plan | options | comparison | receipt | status }
actions      { actions: Action[] }                              reply-level buttons
watch        { item: { id, title, href } }                      "Now watching · Goa fares"
suggestions  { suggestions: string[] }                          follow-up chips (≤ 6, short)
error        { code, message, retryable }                       in-band failure (then done)
done         { finishReason: complete|needs_confirmation|error, durationMs }   always last
```

Rules for the real agent runtime (also in the contract header):

1. One `start`, one `done`, nothing after `done`. Send `: ping` every 15 s.
2. `status` carries the whole step every time; the client upserts by `step.id`. Labels are customer words
   ("Comparing 17 flights on Travel EDGE"); `detail` is the short result ("IndiGo non-stop · 79,900 pts for 2").
3. `text` is a delta. A text block ends when a non-text event arrives; the next `text` starts a new bubble.
   Supported formatting: paragraphs, `- ` bullets, `**bold**`.
4. **Every price, date and link the customer sees comes from a tool result inside a card or action** — the model's
   free text only explains. Cards are typed so the model cannot invent a layout.
5. **AHA! never moves money from the chat.**
   - `link` actions open an app screen with everything prefilled (`prefilled` lists what, shown as "Filled in for
     you: Dates · 2 travellers"). The customer pays / confirms OTP there, through the normal checkout.
   - `confirm` actions open a sheet with exactly what will happen (`lines`, `total`, `irreversible`, `note`).
     With `href`: after "yes" the client opens that screen (e.g. the KrisFlyer transfer, which asks for the OTP).
     Without `href`: the client sends `{ action: { id, decision: 'confirm' } }` and the next turn performs it and
     returns a `receipt` card. `action.id` should identify a pending tool call server-side; reject stale ones with
     409 `action_expired`.
   - `prompt` actions send a canned follow-up.
6. What AHA! may do by itself is bounded by `Settings` (permissions, `limits.perActionPoints`, `limits.monthlyPoints`,
   `confirmations`). Locked confirmations (partner transfers, gifts, anything on card) can't be disabled.
7. Stopping = closing the connection. Persist the partial reply with `status: 'stopped'`. A reply left `streaming`
   (e.g. a crash) must be returned as `stopped` by `getConversation`.
8. `retryOf` re-runs a failed or stopped reply: the old reply is replaced; `text` repeats the original message.

`reduceEvent(message, event)` in the contract folds events into the persisted `Message.parts`
(`text | steps | card | actions | watch`). The client and the mock both use it, so a reloaded conversation looks exactly
like the one that streamed — the real back end should persist the same shape.

## Mock behaviour (scripted intents)

`packages/mocks/src/domains/aha.ts` builds each reply as a `Turn` (steps with realistic durations, text in 1–3 word
chunks with pauses after punctuation, cards, actions, chips) and honours the `AbortSignal`. It reads live data through
`internal(...)` — `wallet.getWallet`, `wallet.expiring`, `account.me/listCards/listTravellers/listMemberships`,
`trips.listTrips`, `home.homeFeed` (bills/subscriptions via providers) and every `search.*` provider — each wrapped so a
domain that isn't built yet falls back to sensible values.

| Say | AHA! does | Hands off to |
|---|---|---|
| "Plan a Goa trip for two under 40,000 points" | 5 steps → plan card priced **live** from `flights.search` (IndiGo 6E 5102 / 6E 5103, ≈79,900 pts for 2) and `hotels.getHotel` (Cliffside Resort, cheapest breakfast + free-cancellation rate, ≈1,67,000 pts for 3 nights). The trip can't fit in 40,000 points, so AHA! says so, keeps points at the limit and puts the rest on the Burgundy card (10X). Without a limit it keeps 10% of the balance spare. "Watch fares" confirm | `/travel/flights?from=BOM&to=GOI&date=<Sat>&ret=<Tue>&pax=2`, `/travel/hotels/cliffside-resort-vagator?in&out&rooms=1&guests=2` |
| "Find a cheaper stay" / "Make it 4 nights" / "Use fewer points" / "Keep Cliffside" | live comparison of Cliffside / Seaview Villa / Palm Grove (3 nights, rating, beach, on card; rows that are the same for all three fold into one "Same for all" line; on phone one compact row per option, AHA! pick first) / repriced plan / half the points | `/travel/hotels/<id>?in&out&rooms=1&guests=2`, `/travel/hotels?city=GOI&…` |
| "What's the best use of my points?" | options ranked by value per point/mile (KrisFlyer ₹1.80/mile, Travel EDGE ₹0.24, gift cards, card bill) | `/miles/krisflyer` |
| "Transfer my EDGE Miles to KrisFlyer" | checks the linked KrisFlyer account, comparison 10,000 vs all; confirm sheet (irreversible) | `/miles/krisflyer?miles=10000` (or `/miles/krisflyer/link` if not linked) |
| "Pay my card bill with points" (or "…Atlas…") | reads the card bill + balance, comparison minimum / recommended / all points | `/bills/card?card=card_burgundy&amount=5000` |
| "Gift ₹2,000 to Riya on her birthday" | finds Riya in saved travellers, her birthday (2 Nov), Flipkart gift plan scheduled 9 am; "Show other gift cards", "Send it today", "Make it ₹3,000" | `/vouchers/flipkart/gift?amount=2000&to=Riya%20Kapoor&date=…&message=…` |
| "What am I paying for every month?" | subscriptions audit (₹1,241/month, Audible unused 41 days); "Remind me before renewals" confirm → receipt + watch items | `/subscriptions/audible`, `/subscriptions` |
| "Pay Netflix with points" | explains the renewal in points | `/subscriptions/netflix` |
| "Which of my points expire soon?" | 2,400 pts (1,400 on 31 Dec, 1,000 on 31 Jan) + what fits; "Use them for me" confirm → scheduled receipt | `/points/expiring` |
| "What's happening with my trip?" | next upcoming trip, live status card (route, seat, bags, timeline); "Check me in when it opens" confirm (if not allowed in Settings) | `/trips/K4T7QM`, `/aha/watch` |
| "What if it's delayed?" | explains the watch rules, reflecting Settings ("move your cab" vs "ask first") | `/aha/settings` |
| "hi", "what can you do" | greeting with live balance / expiry / bill; capabilities | — |
| anything else | searches every `search.*` provider and shows hits as options, or says plainly what it can do | `/search?q=` |
| any message containing `#error` | a tool step fails → error row; **Try again** succeeds | — |

Confirm decisions handled: `watch-fares:GOI:<out>:<back>`, `remind-renewals`, `auto-expiring`, `auto-checkin:<ref>`
(decline → "No problem. I haven't changed anything."). They update the watch list, so `/aha/watch` reflects them.

Seeds: three past conversations (best use of points, Goa trip, subscriptions) built by running the same intents, five
watch items, five alerts including the *while you slept* flight story, and default settings (move cabs ✓, fare
alerts ✓, check-in ✗, expiring points ✗, subscriptions ✗; 2,000 pts per action, 10,000 a month; quiet 10 pm–7 am).

## Demo walkthrough (3 minutes)

1. Home → type in the AHA! bar "Plan a Goa trip for two using my points" → AHA! rises in. Watch the panel tick through
   5 steps and the plan land with live prices, the total and the points + card split. Drag the Pay-your-way slider.
2. Tap **Find a cheaper stay** (chip) → comparison with the AHA! pick. Tap **Make it 4 nights** → repriced plan.
3. **Watch fares** → confirm sheet → receipt, "Now watching · Goa fares". Open **Watching**: it's there, next to
   the *while you slept* story (cab moved to 06:10).
4. **Book flights** → flight results open with BOM → GOI, dates and 2 travellers filled in.
5. Back in AHA!: "Transfer my EDGE Miles to KrisFlyer" → irreversible confirm → transfer page with 10,000 prefilled.
6. "Gift ₹2,000 to Riya" → birthday found, scheduled 9 am → **Send Flipkart gift**.
7. Ask something long, hit **Stop** → "You stopped this reply · Ask again". Send "Plan Goa #error" → **Try again**.
8. **Settings**: turn on Web check-in → ask "What's happening with my trip?" — AHA! no longer asks, it says it will.

## Known gaps

- The home AHA! teaser (`features/home/aha-teaser.tsx`, not mine) still shows the old scripted Goa numbers (11,600 +
  24,200 = 35,800 pts). AHA! now quotes live journey prices (≈2,46,900 pts), so the teaser should be updated to match.

- The deep links follow the routes in SCREENS.md; their query names (`/miles/krisflyer?miles=`, `/bills/card?card=&amount=`,
  `/vouchers/flipkart/gift?amount=&to=&date=&message=`, `/travel/hotels?city=&in=&out=&rooms=&guests=`) still need
  to be read by those journeys to actually prefill. The hotel id `cliffside-resort-vagator` must exist in the hotels mock;
  Lemon Tree / Ronil link to Goa search results.
- The mock is scripted (regex intents). Free-form questions outside the table fall back to search + suggestions.
- Voice uses the browser's Web Speech API (Chrome / Safari); elsewhere the mic explains that voice isn't available.
- Conversation delete exists in the contract but has no UI yet.
- Copy passes through `nb()` (features/aha/bits.tsx): brand names, dates, times, flight numbers and amounts never split across lines, and hyphenated words stay whole.
- Shared-code finding: `EndpointInput<E>` in `packages/api/src/endpoint.ts` resolves to `{}` for every endpoint
  (`params?:` is optional on `Endpoint`, so `E['params']` is `P | undefined` and never extends `ZodType`). Inputs to
  `useApi` / `useApiMutation` / `stream` are therefore not type-checked anywhere. Fix (shared file): use
  `NonNullable<E['params']>` (same for `query`, `body`) in `EndpointInput`.
