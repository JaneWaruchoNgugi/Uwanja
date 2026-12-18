# Architecture

Uwanja is a Next.js App Router app on Vercel with Firebase as its only backend.

```
apps/web                Next.js 16 app (UI, API routes, games)
packages/shared-types   Firestore / RTDB document types shared by client and server
packages/game-sdk       Game contract, seeded RNG, Nganya Rush stage, scoring and validator
packages/economy        Catalogue (liveries), gem packs, ledger id helpers
firebase/               Security rules, indexes, emulator config, rules tests
docs/                   This documentation
```

## Trust boundaries

| Layer | Trusted for | Never trusted for |
| --- | --- | --- |
| Browser | Rendering, input, reading its own data | Balances, rewards, scores, purchases, payment state |
| Firestore / RTDB / Storage rules | Who may read which documents; the few fields a player may edit | Anything with money in it (all server-written) |
| API routes (`app/api/*`, Node runtime) | Every write that touches currency, inventory, sessions, leaderboards, payments | Client-supplied amounts or scores |
| Firebase Admin SDK | Server-side writes, ID token and App Check verification | — |

Every API route verifies the Firebase ID token (with revocation check), checks the
profile is not suspended, applies a Firestore-backed rate limit, and validates the
body with zod. App Check is verified on every route and enforced when
`APP_CHECK_ENFORCE=true`.

## Data model (Firestore)

| Path | Written by | Read by |
| --- | --- | --- |
| `users/{uid}` | server; owner may edit `displayName`, `bio`, `avatar`, `avatarUrl`, `lastSeen` | owner |
| `publicProfiles/{uid}` | server; owner may edit `displayName`, `avatar` | signed-in players |
| `usernames/{name}` | server (in the bootstrap transaction) | anyone (`get` only) |
| `wallets/{uid}` | server | owner |
| `transactions/{txId}` | server (ledger) | owner |
| `inventory/{uid}`, `inventory/{uid}/{category}/{itemId}` | server | owner |
| `gameSessions/{sessionId}` | server | owner |
| `leaderboards/{gameId}/entries/{uid}` and `/periods/{d-…, w-…, m-…}/entries/{uid}` | server | anyone |
| `paymentTransactions/{reference}` | server | owner |
| `gameWaitlist/{gameId}/subscribers/{uid}` | owner (Coming Soon games only) | owner |
| `rateLimits`, `rewardCaps`, `stripeEvents` | server | nobody |

Realtime Database holds only transient state: `presence/{game}/{room}/{uid}`,
`players/{game}/{room}/{uid}` (position, ~8 Hz) and `liveLeaderboards/{game}`
(server-written). Rules bound every field and reject extra keys.

## The ledger

Balances live in `wallets/{uid}` and change only inside a Firestore transaction
that also writes a `transactions/{txId}` entry with the signed amount and
`balanceAfter`. Transaction ids are deterministic, so retries are idempotent:

| Event | Ledger id |
| --- | --- |
| Welcome bonus | `welcome_{uid}` |
| Run reward | `run_{sessionId}` |
| Store purchase | `buy_{uid}_{idempotencyKey}` |
| Gem purchase | `pay_{reference}` |

If the id already exists the operation returns the earlier result and changes nothing.

## Runs and anti-cheat

1. `POST /api/games/sessions` creates `gameSessions/{id}` with a random seed and an expiry.
2. The client builds the stage with `generateStage(seed)` (game-sdk) and records
   id-based events: coin, passenger, checkpoint, beat, drift, crash, finish.
3. `POST /api/games/submit-score` rebuilds the same stage and runs `validateRun`:
   duration against the server clock, reachability at the verifier's top speed,
   ids exist and are unique, beat spacing and windows, drift length within the
   zone, ordering by distance, score ceiling.
4. The server recomputes the score with the same `scoreRun` used by the HUD; the
   client's score is ignored. One transaction closes the session (anti-replay),
   applies the per-run (400) and daily (2,500, Nairobi day) Shilling caps, writes
   the ledger entry, leaderboards and XP.

## Payments

Gems are only credited by a verified provider event:

- **M-Pesa STK Push**: `initiate` creates a pending `paymentTransactions/{ref}`;
  the callback must carry the secret URL token, match the `CheckoutRequestID`,
  match amount and currency, and (by default) be confirmed with an STK Query.
- **Stripe Checkout**: the webhook verifies the signature on the raw body,
  de-duplicates by event id, and matches amount and currency.

Both paths finish in `completePayment`, which is idempotent per reference. Live
payments are refused unless `PAYMENTS_LIVE_ENABLED=true`. No card data, PINs or
payment credentials are stored.
