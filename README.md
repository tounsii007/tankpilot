# TankPilot

Smart fuel-station companion with real-time prices, route planning,
and per-vehicle cost tracking.

## Stack

| Layer       | Tech |
|-------------|------|
| Frontend    | Vite 6 · React 19 · TypeScript · Tailwind v4 · Framer Motion · Recharts · React-Router 7 · Leaflet |
| Backend     | Hono · `node:sqlite` (built-in, zero-deps) · bcryptjs · jose JWT · zod |
| Auth        | Email + password (cost-12 bcrypt) · Google OAuth 2.0 with PKCE · httpOnly cookies · refresh-token rotation · login audit |
| Payments    | Stripe (Cards / Apple Pay / Google Pay) · PayPal Smart Buttons — both with mock fallback for local dev |
| Tests       | Vitest 3 · React Testing Library · jsdom for client, Node for server · **237 passing tests** |

## Quick start

```bash
# 1. Install
npm install

# 2. (Optional) copy env template & customize
cp .env.example .env

# 3. Run both servers concurrently with prefixed logs
npm run dev:all
# or in two terminals:
#   npm run server   # API on :3001
#   npm run dev      # Web on :5173 (proxies /api → :3001)
```

Open <http://localhost:5173>. The API runs on <http://localhost:3001>.

## Environment variables

All optional in dev. Copy `.env.example` to `.env` and fill in only what you need.

| Var | Default | Purpose |
|-----|---------|---------|
| `PORT` | `3001` | API port |
| `JWT_SECRET` | (dev fallback) | **Required in production.** 48+ random bytes recommended. |
| `DB_PATH` | `./server/data.db` | SQLite file path |
| `WEB_ORIGIN` | (auto) | Allowed CORS origin in production |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` | empty → mock | Real Google OAuth |
| `STRIPE_SECRET_KEY` / `VITE_STRIPE_PUBLISHABLE_KEY` | empty → mock | Real Stripe Payment Intents |
| `PAYPAL_CLIENT_ID` / `PAYPAL_SECRET` | empty → mock | Real PayPal Orders v2 |

When OAuth/payment credentials are unset, TankPilot uses a **mock provider**
that round-trips the full API contract — so the UI flow is identical
whether you have real keys or not.

## Scripts

```
npm run dev          # Vite dev server
npm run server       # Hono API in watch mode
npm run dev:all      # both, with [api]/[web] prefixed output
npm run build        # type-check + bundle for production
npm run preview      # serve the built dist/
npm run test         # vitest run (client + server)
npm run test:watch   # vitest watch mode
npm run test:ui      # vitest UI in browser
npm run test:coverage
```

## Project layout

```
tankpilot/
├── server/                 # Hono + SQLite API
│   ├── auth/               # register / login / OAuth / sessions / audit
│   ├── billing/            # plans · subscriptions · Stripe · PayPal
│   ├── middleware/         # auth · CSRF · rate-limit · request-id
│   ├── db.ts               # schema + migrations (auto-run on import)
│   └── index.ts            # Hono app + middleware wiring
├── src/                    # Vite + React frontend
│   ├── pages/              # route components (lazy-loaded)
│   ├── components/
│   │   ├── ui/             # primitive UI (Button, FancySelect, Modal, …)
│   │   ├── auth/           # GoogleSignInButton
│   │   ├── billing/        # PlanBadge · FeatureGate · PayPalButton · AnimatedPrice
│   │   ├── settings/       # AvatarUpload · VehicleEditModal
│   │   ├── stations/       # InteractiveMap · StationCard · …
│   │   └── landing/        # Hero · Features · Stats · CTA · …
│   ├── contexts/           # ThemeContext · AuthContext
│   ├── billing/            # SubscriptionContext + plan catalogue
│   ├── i18n/               # de / en / fr translation system
│   ├── api/                # typed fetch wrapper (auto-refresh on 401)
│   └── lib/                # userAgent · helpers
├── scripts/dev-all.mjs     # concurrent dev runner
└── vitest.config.ts        # two projects (client + server)
```

## Security overview

- **Passwords:** bcrypt cost 12, minimum 8 chars, OWASP-style policy
  (3-of-4 of upper/lower/digit/symbol).
- **Sessions:** opaque 48-byte refresh token; SHA-256-hashed before storage.
  15-min access token in httpOnly cookie; 30-day refresh in a path-scoped
  httpOnly cookie. Auto-rotates on every `/refresh` call.
- **CSRF:** double-submit-style guard — requires `Origin` or `Sec-Fetch-Site`
  on all unsafe methods. SameSite=Lax cookies stop the worst already.
- **Rate limiting:** in-memory bucket on `/register` (5/h) and `/login`
  (10/15min). Replace with Redis in production.
- **Audit log:** every register / login / logout / OAuth-login persisted
  with masked IP + User-Agent; visible in Settings → Security.
- **OAuth:** PKCE (RFC 7636) on the Authorization Code flow. State is
  one-time, 10-min TTL, persisted in `oauth_states`.
- **Timing safety:** `loginWithPassword` always performs a bcrypt compare,
  even for unknown emails, to avoid timing-based user-enumeration.
- **Secure headers:** `secureHeaders()` middleware sets HSTS, X-Frame, etc.
- **Server-authoritative pricing:** the client sends `planId + cycle`; the
  server computes the amount. Promo codes are validated server-side.

## Testing

Tests live next to the code they cover and are split into two Vitest
projects so client tests get jsdom + RTL setup, and server tests run
in plain Node:

```bash
# Run everything
npm test

# Only the backend (fast)
npx vitest run --project server

# Only the frontend
npx vitest run --project client
```

## License

ISC
