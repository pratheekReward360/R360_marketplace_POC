# EDGE REWARDS 3.0

The complete EDGE REWARDS front end for Axis Bank — every journey, web and phone — by Reward360.

**Stack:** Next.js 16.4 · React 19.3 (React Compiler, View Transitions) · TypeScript · Tailwind CSS 4 · Motion ·
TanStack Query · Zod · Radix UI. pnpm monorepo, ready for an Expo app to share the contract and logic.

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:3100
```

Runs on a built-in mock back end with demo data (it remembers what you do; Account → Preferences → Reset demo data).

## Find your way

| | |
|---|---|
| `docs/SCREENS.md` | Every journey and screen (114) |
| `docs/CONVENTIONS.md` | How the front end is built (design rules, patterns) |
| `docs/BACKEND.md` | How to connect the real back end |
| `docs/openapi.json` | The API contract (`pnpm openapi` regenerates it) |
| `docs/journeys/*.md` | Per-journey notes and demo walkthroughs |
| `apps/web` | The Next.js app (routes in `app/`, screens in `features/`, kit in `components/`) |
| `packages/tokens` | Design tokens (colours, type, spacing, motion) |
| `packages/core` | Formatting and points maths |
| `packages/api` | The typed API contract + client |
| `packages/mocks` | The demo back end |

## How this was made

The full record of how EDGE 3.0 was created — every prompt, the whole conversation, every builder and reviewer agent's brief and report, the design reviews and screenshots — is in [`history/`](history/README.md).
