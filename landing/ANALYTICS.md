# Analytics (CDP / RudderStack + Google Analytics)

This app can send the **same analytics events** to multiple destinations:

- CDP (RudderStack) via `lib/analytics/ams.ts`
- Google Analytics 4 (GA4)

It sends **page view events** automatically for every route change (Next.js App Router).

## Setup

Set these values in `.env.local`:

- **CDP (RudderStack)**:
  - `NEXT_PUBLIC_AMS_ENABLED=true`
  - `NEXT_PUBLIC_AMS_WRITE_KEY=...`
  - `NEXT_PUBLIC_AMS_DATA_PLANE_URL=...`
  - (optional) `NEXT_PUBLIC_AMS_LOG_LEVEL=ERROR|WARN|INFO|DEBUG`

- **Google Analytics (GA4)**:
  - `NEXT_PUBLIC_GA_ENABLED=true`
  - `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX`

- **Google Tag Manager**:
  - `NEXT_PUBLIC_GTM_ENABLED=true`
  - `NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX`

If a destination is disabled (or missing required config), it won't receive events.

> Backward-compat: `NEXT_PUBLIC_RUDDERSTACK_*` env names are still supported.

## Page events (automatic)

`components/analytics/PageViewTracker.tsx` is mounted in `app/layout.tsx` and calls `rudder.page(...)`:

- once on initial page load
- on every client-side navigation

Payload includes:

- `page_path`: actual pathname (may include ids)
- `page_template`: normalized pathname (ids replaced with `:id`) to reduce cardinality
- `page_search`: sanitized query string (sensitive keys like `code`, `state`, `token` are removed)
- `page_url`: sanitized full URL
- `previous_url`: previous SPA URL (helps with funnels)

## Identify (login/session)

On login and on session restore we call `identify(userId, traits)` using `programCustomerId` from the LMS profile summary.

Logout calls `reset()` to clear the anonymous/user state.

### PII policy

PII is **always SHA-256 hashed** before being sent (email/phone/name/programCustomerId). Raw PII is never sent in analytics payloads.

## User context on every event (masked)

Every `page()` and `track()` payload automatically includes:

- `user_context` (from `lib/analytics/userContext.ts`)

It includes rich user/session-related data (login state, points/miles info, etc.), with **PII SHA-256 hashed** (email/phone/name/programCustomerId).

## Tracking custom events

Use:

- `rudderTrack(eventName, properties)` from `lib/analytics/ams.ts`

Example:

```ts
import { rudderTrack } from "@/lib/analytics/ams";

rudderTrack("add_to_cart", { productId, quantity: 1 });
```

## Event catalog (implemented)

All events are sent via `lib/analytics/events.ts` which also **drops common PII fields** from payloads (deep sanitize).

### Search

- **`search_submitted`**
  - `query`, `currencyType`, `page`, `perPage`, `source`
- **`search_cleared`**
  - `previous_query`, `source`
- **`search_results_viewed`**
  - `query`, `currencyType`, `page`, `perPage`, `results_count`, `total_count`

### Views

- **`store_viewed`**
  - `source`
- **`category_viewed`**
  - `category_slug`, `product_type`, `filters{...}`
- **`category_filters_changed`**
  - `category_slug`, `filters{...}`
- **`product_viewed`** / **`voucher_viewed`**
  - product payload:
    - `product_id`, `uuid`, `slug`, `name`, `brand`, `category`, `product_type`
    - pricing: `mrp`, `actual_points`, `discount`, `in_stock`
  - plus: `currency_type`, `quantity`, `source`
- **`vouchers_viewed`**
  - `source`
- **`deals_viewed`**
  - `active_tab`, `sort_order`, `redeem_count`, `earn_count`
- **`deal_viewed`**
  - `deal_id`, `deal_name`, `has_disclaimer`, `redirect_domain`

### Clicks

- **`product_clicked`**
  - product payload + `currency_type`, `source`
- **`voucher_clicked`**
  - product payload + `source`
- **`deal_clicked`**
  - `deal_id`, `deal_name`, `tab`, `source`

### Cart / Wishlist

- **`add_to_cart`** / **`remove_from_cart`**
  - product payload + `currency_type`, `quantity`, `source`
- **`cart_quantity_changed`**
  - product payload + `currency_type`, `old_quantity`, `new_quantity`, `direction`, `source`
- **`pdp_quantity_changed`**
  - product payload + `currency_type`, `old_quantity`, `new_quantity`, `direction`, `source`
- **`add_to_wishlist`** / **`remove_from_wishlist`**
  - product payload + `currency_type`, `source`
- **`wishlist_cleared`**
  - `currencyType`, `previous_count`

### Payment / Checkout

- **`redeem_points_started`** / **`redeem_points_failed`**
  - `currencyType`, `points_to_redeem`, `error_message?`
- **`order_initiated`** / **`order_initiate_failed`**
  - `currencyType`, `order_reference?`, `order_confirmed?`, `payment_url_present?`, `payment_gateway_domain?`
  - flags only (no PII): `has_shipping_address`, `has_voucher_email`, `has_voucher_phone`
- **`payment_redirected_to_gateway`**
  - `order_reference?`, `payment_gateway_domain?`
- **`payment_modal_opened`** (Razorpay checkout opened)
  - `order_reference?`, `currencyType?`, `payment_gateway?` (default: razorpay)
- **`payment_modal_dismissed`** (user closed modal or payment failed in gateway)
  - `order_reference?`, `currencyType?`, `dismiss_reason?` (user_cancelled | payment_failed | closed), `payment_gateway?`
- **`payment_confirmation_started`** / **`payment_confirmation_failed`**
  - `gateway_param_keys[]` (keys only, no values), `error_message?`
- **`payment_success`** / **`payment_failure`**
  - `currencyType`, `order_reference`, `total_points_used?`, `item_count?`, `product_ids?`
  - `payment_failure` also: `error_message?`, `failure_reason?` (e.g. confirmation_failed)
