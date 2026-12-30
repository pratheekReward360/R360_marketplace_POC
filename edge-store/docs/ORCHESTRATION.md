# The orchestration layer

One server-side door between the store's screens and whatever answers them: demo products today, Medusa next, the bank's
points and payment services after that. It lives in `packages/orchestrator`.

```
browser  ── TanStack Query ──►  /EdgeStore/api/store/*  ─┐
                                                          ├─►  gateway ─► routes ─► catalogue ◄── demo range
server components (first HTML)  ── orchestrator().call ──┘                                   ◄── Medusa Store API
```

| Part | File | Job |
|---|---|---|
| Contract | `packages/api/src/contract` | What screens may ask and what they get back. Unchanged by this layer |
| Gateway | `src/gateway.ts` | Finds the endpoint, checks the input, runs it, turns failures into the contract's error shape, logs them with a request id |
| Routes | `src/catalogue/routes.ts` | One line per endpoint. No HTTP, no Medusa |
| Catalogue | `src/catalogue/live.ts` | Keeps the products in memory, reloads them, rides out an outage |
| Sources | `src/catalogue/demo.ts`, `src/medusa/source.ts` | Where products come from. Another system is one more `CatalogueSource` |
| Medusa | `src/medusa/{client,wire,map}.ts` | Timeouts and retries; the shape we rely on; Medusa product → store product |

## Connect Medusa (v2)

1. Copy `apps/web/env.example` to `apps/web/.env.local` and set `STORE_BACKEND=medusa`, `MEDUSA_URL` and
   `MEDUSA_PUBLISHABLE_KEY` (Medusa Admin → Settings → Publishable API keys). Medusa needs a region in INR.
2. `pnpm medusa:check` reads the products, says how many can be shown and why others were left out, and prints five prices.
   **Compare those prices with Medusa.** Amounts are read as rupees, not paise.
3. Build and start as usual. Medusa must be running during the build. Photos from other hosts go in `MEDUSA_IMAGE_HOSTS`, before the build.

What a Medusa product needs:

| In Medusa | In the store |
|---|---|
| `handle` | The product's address and id |
| Category whose **handle** is a sub-category id in `taxonomy.ts` (e.g. `audio-headphones`), or whose name only one sub-category has | The shelf. Without one the product is left out |
| A price in INR for the region | Points, at ₹0.20 each. A price list sale shows as fewer points than usual |
| Thumbnail or image | Photos. Without one the product is left out |
| Options (colour, size, shade) and stock | Choices on the product page |
| `metadata`: `brand`, `specs` (`{ "Material": "Steel" }`), `highlights` (list), `warranty`, `delivery_days`, `return_days` | The rest of the page. All optional |

`GET /EdgeStore/api/health` says where products come from, how many there are, how old they are and what was left out.

## Choices

- **An index instead of asking Medusa on every click.** The Store API gives no filter counts, order by price or brand list. All
  products are read into the same index the demo uses and read again when they are 5 minutes old. Medusa stays the owner.
  Prices can therefore be a few minutes old while browsing, so the cart and payment step must ask Medusa itself.
- **TanStack Query stays in the browser**, where it already caches, retries and refreshes. It talks to this layer only.
- **No gRPC.** Medusa speaks HTTP and JSON, and browsers cannot call gRPC directly. If a bank service offers only gRPC,
  its client goes behind a route here and nothing else changes.
- **No Medusa SDK.** Two reads do not need it, and checking answers ourselves catches a changed field at the door.
- **When Medusa is down** the store keeps showing the last good products. Demo products are never shown in their place. A server that
  has never reached Medusa answers 503 and tries again every few seconds.

## Not on Medusa yet

Cart, wishlist, checkout, orders and sign-in still run on the demo in the browser. Next, in this order:

1. **Cart**: Medusa cart id in an HttpOnly cookie, contract routes for `store.cart.*`, a variant id for each choice.
2. **Sign-in**: which system owns the customer, and how its session reaches Medusa.
3. **Checkout**: a Medusa payment provider for points + card, then `store.orders.*` from Medusa orders.

One product has one price in the store today. Options with different prices show the lowest, and the log lists them (`catalogue.mixed_prices`).

## Tests

`pnpm test` runs the gateway, the mapping, retries and an outage against a stand-in Medusa (`test/fake-medusa.ts`). It is
written from Medusa's published types, so it does not replace step 2 above. To run the store on it:
`cd packages/orchestrator && npx tsx test/fake-medusa.ts 9000`, with the key `pk_test`.
