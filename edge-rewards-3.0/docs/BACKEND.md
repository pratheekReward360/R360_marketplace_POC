# Connecting the real back end

The front end is complete and runs today on an in-browser **mock back end** with demo data. Every screen talks to the
back end through one typed contract, so connecting the real services is a configuration change plus implementing the
endpoints — no screen code changes.

## 1. The contract

- Source of truth: `packages/api/src/contract/*.ts` (Zod schemas + endpoint definitions, one file per domain).
- Generated OpenAPI 3.1: run `pnpm openapi` → **`docs/openapi.json`**. Hand this to the back-end team; it lists every
  path, method, request, response and documented error code.
- Conventions:
  - JSON over HTTPS, `Authorization: Bearer <token>` (from `POST /auth/otp/verify`, or your Axis SSO hand-off).
  - Errors: HTTP status + body `{ "error": { "code": "insufficient_points", "message": "…", "details": … } }`.
    The UI shows `message` to the customer, so write it in plain language.
  - Points are integers. Rupees are numbers. 1 EDGE REWARD Point = ₹0.20 (configurable in `packages/core/src/points.ts`).
  - Lists use cursor paging: `?cursor=&limit=` → `{ items, total, nextCursor }`.
  - Dates `YYYY-MM-DD`; timestamps ISO 8601 with offset.
  - AHA! uses Server-Sent Events (`text/event-stream`, one JSON event per `data:` line) — see `contract/aha.ts`.

## 2. Switch the app to the real back end

```bash
# apps/web/.env.local
NEXT_PUBLIC_API_MODE=live
NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com/edge/v1
```
`lib/providers.tsx` then uses `httpTransport` instead of the mocks. Token storage is in `httpTransport({ getToken })` —
replace `sessionStorage` with your SSO/session approach (an HttpOnly cookie via a same-origin proxy is recommended:
add a Next.js route handler or rewrite to proxy `/api/*` to the gateway).

You can also switch **one domain at a time**: keep `installMocks()` and wrap the transport so selected endpoint ids go
to HTTP and the rest stay mocked (useful while services come online).

## 3. The flows that matter most

**Checkout (every journey).** The domain creates a *draft* (flight hold, cart checkout, voucher order, bill…) and returns
its id. The client then calls:
1. `POST /payments/intents` `{ purpose: { kind, refId, title }, totalPoints, split: { points, inr, cardId } }`
   → `status`: `succeeded` | `requires_otp` (points ≥ 50,000) | `requires_card_auth` (any card part).
2. `POST /payments/intents/{id}/confirm` `{ otp?, cvv? }` → `succeeded` with `result: { orderId, href, title }`.
3. The app navigates to `result.href` (the order/trip page). The back end debits points, charges the card via the PG,
   fulfils the draft, writes the points ledger line and the order.

**Orders.** Every purchase appears in `GET /orders` (one summary row per order with an `href` to its detail page).

**Trips.** Flights, hotels and experiences are returned by `GET /trips` with a typed `details` block per trip type.

**Home.** `GET /home` is a curated feed (CMS-friendly). Live numbers come from `GET /wallet`.

**Search.** `GET /search?q=` returns grouped hits; each hit has an `href` into the app.

## 4. What the mocks do (for reference)

`packages/mocks/src` mirrors the behaviour each endpoint should have — validation, error codes, state changes
(balances, orders, trips, notifications). Read a domain's mock to see the expected business rules.
Demo rules: OTP `000000` is wrong; CVV `000` is declined; anything else succeeds.

## 5. Native app (Expo)

`packages/{tokens,core,api}` have no web dependencies. An Expo app imports the same contract, client, formatting and
design tokens; only the screens are rebuilt with React Native components.

## Images

The demo serves every photo from `apps/web/public/assets/photos/` (stand-ins, no outside image host). When the real
back end returns image URLs from its own CDN, add that host to `images.remotePatterns` in `apps/web/next.config.ts`.
next/image then resizes and serves AVIF/WebP for each screen, as it does for the local files today.
