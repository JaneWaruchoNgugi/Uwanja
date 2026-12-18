# API

All routes are under `/api`, run on the Node.js runtime, and return JSON. Errors
look like `{ "error": { "code": "…", "message": "…" } }`.

Authenticated routes need `Authorization: Bearer <Firebase ID token>`. When App
Check is configured, send `X-Firebase-AppCheck: <token>` (required when
`APP_CHECK_ENFORCE=true`). The browser helper `lib/api/client.ts` adds both.

| Method | Path | Auth | Purpose | Rate limit |
| --- | --- | --- | --- | --- |
| POST | `/profile/bootstrap` | yes | Create profile, username reservation, wallet (+250 Sh), inventory. Idempotent. | 10 / h |
| POST | `/games/sessions` | yes | Start a run. Body `{ gameId }`. Returns `{ sessionId, seed, startedAt, expiresAt }`. | 40 / h |
| POST | `/games/submit-score` | yes | Submit a run (see below). Returns verified score, stats, reward. | 30 / h |
| GET | `/games/stats` | no | Players online per game (from RTDB presence, cached 15 s). | — |
| GET | `/wallet/balance` | yes | Current balances. | — |
| GET | `/wallet/transactions` | yes | Latest ledger entries. | — |
| POST | `/store/purchase` | yes | `{ itemId, idempotencyKey }`. Buys a catalogue item with Shillings or Gems. `402` if the balance is too low. | 30 / 10 min |
| POST | `/inventory/equip` | yes | `{ itemId }`. Equips an owned item. | 60 / 10 min |
| POST | `/payments/mpesa/initiate` | yes | `{ packId, phone, idempotencyKey }`. Sends an STK Push. | 5 / 10 min |
| POST | `/payments/mpesa/callback` | URL token | Daraja callback. Always acknowledges; credits only verified success. | — |
| POST | `/payments/stripe/checkout` | yes | `{ packId, idempotencyKey }`. Returns a Checkout URL. | 10 / 10 min |
| POST | `/payments/stripe/webhook` | Stripe signature | Credits gems on `checkout.session.completed` / `async_payment_succeeded`; marks failures. | — |

## Run submission

```json
{
  "sessionId": "s_…",
  "durationMs": 74120,
  "distance": 3000,
  "finished": true,
  "clientScore": 10270,
  "events": [
    { "t": 5120, "type": "coin", "id": "c3" },
    { "t": 21050, "type": "beat", "id": "cp0", "judgement": "perfect" },
    { "t": 21400, "type": "checkpoint", "id": "cp0" },
    { "t": 74120, "type": "finish" }
  ]
}
```

Status codes: `400` unknown session or invalid body, `401` missing or bad token,
`403` someone else's session, suspended account or App Check failure, `409` session
already submitted, `413` body too large, `422` run failed verification, including an
expired session (the session is then closed as rejected), `429` rate limited, `503`
server missing Firebase Admin credentials.
