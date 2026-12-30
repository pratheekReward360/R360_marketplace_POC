# AHA! — the EDGE REWARDS agent (SCREENS.md §12)

> This copy is EdgeStore. It has no home page, Travel EDGE, Bill Pay, Subscriptions, Grab Deals or Points/Miles Transfer.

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
| 12.1 | `/aha` | New chat. Empty state with personalised prompt starters. `/aha?q=…` starts a conversation with that prompt. Once the first message is sent the URL becomes `/aha/<id>` (via `history.replaceState`, no reload). |
| 12.2 | `/aha/[id]` | Resume a conversation (same chat UI). Unknown id → "We couldn't find that chat" + start new. |
| 12.3 | `/aha/history` | Past conversations grouped by day (Today, Yesterday, This week…), search, "AHA! is watching" rail. |
| 12.4 | `/aha/watch` | "AHA! is watching": tracked items with pause/resume, alerts log. |
| 12.5 | `/aha/settings` | What AHA! may do on its own, spend limits (per action + monthly cap), always-ask rules (some locked), quiet hours, what AHA! remembers (forget one / everything), and the rules read back "in plain words". |

All AHA! routes are *bare* (no site header / tab bar). AHA! brings its own chrome:

- **Web (≥1024):** Axis lockup + open EDGE REWARDS wordmark + AHA! orb/name, then New chat · History · Watching · Settings,
  the live points pill and a close button. The chat is two panes inside the page container: conversation on the left
  (~760px, starts at the top; user bubbles burgundy on the right, AHA! bubbles white on the left, never full width) and a
  **live panel** on the right, as tall as its content: the step checklist while AHA! works ("Working on it · step 3"),
  then the current card in full (plan, live *Pay your way* preview), "How AHA! got here", and arrows to step through
  earlier cards. The card's total and actions sit in a **sticky panel footer**, so the next step is always on screen at
  1440×900 and 1280×800. Before any card the panel shows your points, what's coming up (expiring points, orders) and what AHA! is watching. In the chat a card shows as a compact reference ("Your plan · Show →").
- **Phone:** full-screen chat. Top bar: close, AHA! orb + "Your EDGE REWARDS agent" (tap for New chat / History /
  Watching / Settings), live points pill. Cards render inline at full width (out of the orb gutter), comparisons become
  one row per option, action buttons are full width and stacked (labels wrap, never truncate). Composer pinned to the
  bottom with mic; follow-up chips scroll sideways, fading at both edges. Sub-pages use the kit `phoneActions`.
- Entering uses the `nav-up` transition (header "Ask AHA!", tab bar orb). Sub-pages use
  `nav-forward` / `nav-back`.

States covered: empty (starters), loading (chat skeleton, list skeletons), thinking (typing dots), streaming (step
checklist spinner → tick, text with a caret, cards animate in), stopped ("You stopped this reply · Ask again"),
error ("That didn't work" + Try again; retry replaces the failed reply), confirmation pending (confirm sheet), action
done ("Watch price: done"), conversation not found, empty history / search with no matches, nothing watched.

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
watch        { item: { id, title, href } }                      "Now watching · …"
suggestions  { suggestions: string[] }                          follow-up chips (≤ 6, short)
error        { code, message, retryable }                       in-band failure (then done)
done         { finishReason: complete|needs_confirmation|error, durationMs }   always last
```

Rules for the real agent runtime (also in the contract header):

1. One `start`, one `done`, nothing after `done`. Send `: ping` every 15 s.
2. `status` carries the whole step every time; the client upserts by `step.id`. Labels are customer words
   ("Comparing products"); `detail` is the short result.
3. `text` is a delta. A text block ends when a non-text event arrives; the next `text` starts a new bubble.
   Supported formatting: paragraphs, `- ` bullets, `**bold**`.
4. **Every price, date and link the customer sees comes from a tool result inside a card or action** — the model's
   free text only explains. Cards are typed so the model cannot invent a layout.
5. **AHA! never moves money from the chat.**
   - `link` actions open an app screen with everything prefilled (`prefilled` lists what, shown as "Filled in for
     you: Amount · Message"). The customer pays / confirms OTP there, through the normal checkout.
   - `confirm` actions open a sheet with exactly what will happen (`lines`, `total`, `irreversible`, `note`).
     With `href`: after "yes" the client opens that screen.
     Without `href`: the client sends `{ action: { id, decision: 'confirm' } }` and the next turn performs it and
     returns a `receipt` card. `action.id` should identify a pending tool call server-side; reject stale ones with
     409 `action_expired`.
   - `prompt` actions send a canned follow-up.
6. What AHA! may do by itself is bounded by `Settings` (permissions, `limits.perActionPoints`, `limits.monthlyPoints`,
   `confirmations`). Locked confirmations (gifts, anything on card) can't be disabled.
7. Stopping = closing the connection. Persist the partial reply with `status: 'stopped'`. A reply left `streaming`
   (e.g. a crash) must be returned as `stopped` by `getConversation`.
8. `retryOf` re-runs a failed or stopped reply: the old reply is replaced; `text` repeats the original message.

`reduceEvent(message, event)` in the contract folds events into the persisted `Message.parts`
(`text | steps | card | actions | watch`). The client and the mock both use it, so a reloaded conversation looks exactly
like the one that streamed — the real back end should persist the same shape.

## Mock behaviour (scripted intents)

`packages/mocks/src/domains/aha.ts` builds each reply as a `Turn` (steps with realistic durations, text in 1–3 word
chunks with pauses after punctuation, cards, actions, chips) and honours the `AbortSignal`. It reads live data through
`internal(...)` — `wallet.getWallet`, `wallet.expiring`, `account.me/listCards` and every `search.*` provider — each wrapped so a
domain that isn't built yet falls back to sensible values.

| Say | AHA! does | Hands off to |
|---|---|---|
| "Find a birthday gift for Riya under 10,000 points" | knows her birthday (three weeks away) and suggests four products that suit her; "See more gift ideas" | `/store/c/all?q=gift for her&max=10000` |
| "Which of my points expire soon?" | 2,400 pts (1,400 on 31 Dec, 1,000 on 31 Jan) + what fits; "Use them for me" confirm → scheduled receipt | `/points/expiring` |
| "hi", "what can you do" | greeting with live balance / expiry; capabilities | — |
| anything else | searches every `search.*` provider and shows hits as options, or says plainly what it can do | `/search?q=` |
| any message containing `#error` | a tool step fails → error row; **Try again** succeeds | — |

## Demo walkthrough

1. Header → **Ask AHA!** → "Best use of my points". Watch the panel tick through the steps and the card land.
2. "Gift ideas for Riya" → birthday found, four products → **See more gift ideas**.
3. "Which of my points expire soon?" → what fits, then a scheduled receipt.
4. Ask something long, hit **Stop** → "You stopped this reply · Ask again". Send any message with `#error` → **Try again**.

## Known gaps

- The mock is scripted (regex intents). Free-form questions outside the table fall back to search + suggestions.
- Voice uses the browser's Web Speech API (Chrome / Safari); elsewhere the mic explains that voice isn't available.
- Conversation delete exists in the contract but has no UI yet.
- Copy passes through `nb()` (features/aha/bits.tsx): brand names, dates, times and amounts never split across lines, and hyphenated words stay whole.
- Shared-code finding: `EndpointInput<E>` in `packages/api/src/endpoint.ts` resolves to `{}` for every endpoint
  (`params?:` is optional on `Endpoint`, so `E['params']` is `P | undefined` and never extends `ZodType`). Inputs to
  `useApi` / `useApiMutation` / `stream` are therefore not type-checked anywhere. Fix (shared file): use
  `NonNullable<E['params']>` (same for `query`, `body`) in `EndpointInput`.
