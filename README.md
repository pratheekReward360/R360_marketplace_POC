# Axis Marketplace POC

The EDGE REWARDS landing page with one new option, **EdgeStore**. Choosing it feels like
moving to a new platform, but it runs here, on the same address.

| Address | What it is | Folder |
|---|---|---|
| `http://localhost:3200/` | Landing page, copied from `LMS_NextJS` | `landing` |
| `http://localhost:3200/EdgeStore` | Store only; opens on the store page. From `edge3-platform-agent-phone-marketplace_updated`, without Home, Grab Deals, Points/Miles Transfer, Travel EDGE, Bill Pay, Subscriptions and Vouchers | `edge-store` |
| `http://localhost:3200/EdgeRewards3.0` | Unchanged copy of the full marketplace. Not offered on the landing page; opens by address only | `edge-rewards-3.0` |

## Run it

Needs Node 22.13 or newer, npm and pnpm.

```bash
npm run setup   # first time only: installs all three apps
npm run dev     # starts all three; Ctrl+C stops them
```

For a demo, `npm run build` once and then `npm start` is much faster than `npm run dev`.

## How it fits together

Each folder is a complete app with its own packages. The landing page runs on port 3200 and passes `/EdgeStore` and
`/EdgeRewards3.0` on to the other two (ports 3201 and 3202) through the rewrites in `landing/next.config.ts`.

- The new options on the landing page: `landing/lib/pocPlatforms.ts`
- The "Redirecting to ..." screen: `landing/hooks/usePlatformRedirection.tsx`
- Each page opened is printed as `[visit]` in the terminal, which shows whether a click arrived
- EdgeStore's products come through an orchestration layer that can read from Medusa: `edge-store/docs/ORCHESTRATION.md`
- Each marketplace keeps its own demo data in the browser, so using one does not change the other.

## Demo content and the real back end

With no back end set, the landing page shows demo content (`landing/common/demo/landingPageDemo.ts`) taken from the
public site, with images loading from the bank's image host. In this mode:

- Sign in shows a short "not connected" message, and Travel EDGE says it is unavailable.
- The original Store, Vouchers, FAQ and other content pages open but have no content.

To use the real back end, copy `landing/env.example` to `landing/.env.local`, fill in `LMS_API_BASE_URL` and
`LMS_API_KEY`, and keep `NEXT_PUBLIC_BASE_PATH` empty. The new option stays in place.
