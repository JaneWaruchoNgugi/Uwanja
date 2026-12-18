# Project status

_Last updated 18 December 2026 (branch `feat/uwanja-mvp`)._

## What works

| Area | State | How it was checked |
| --- | --- | --- |
| Monorepo (Next.js 16, TS strict, Tailwind 4, shadcn-style UI) | Done | `pnpm typecheck`, `pnpm lint`, `pnpm build` all pass |
| Email/password sign-up, sign-in, sign-out, persistence, protected routes | Done | Playwright on the Auth emulator at 4 viewports |
| Google sign-in | Built | Not tested: the emulator popup flow isn't automated yet |
| Profile bootstrap (username, public profile, wallet with 250 Sh, inventory) | Done | e2e + rules tests |
| Lobby matching the neon hub mockups (desktop and mobile) | Done | Screenshots at 1920, 1366, 768, 390 |
| Wallet, ledger, transaction history (server-written only) | Done | Rules tests; e2e checks welcome credit |
| Store and garage (6 liveries, Shillings or Gems), equip | Done | Manual run on emulators |
| Leaderboards: all-time, today, this week, this month | Done | Written by a verified run in the full-run test |
| **Nganya Rush** (Rapier physics, Nairobi expressway, traffic, coins, passenger stages, beat gates, drift zones, HUD, keyboard + touch, pause, quality presets) | Playable | Full run to the finish verified by the server: 10,270 points, +89 Sh; e2e drives, pauses and submits at 4 viewports |
| **Nganya Rush visual redesign** (sunset Nairobi expressway with wet road, graffiti nganyas in traffic, direction gantries, flyover, Uwanja billboards, walking commuters who board and step off at stages, objectives panel, stopwatch, stage bar, combo burst, minimap, speedometer, nitro, new touch controls; mockup in docs/design/nganya-rush-mockup.png) | Built, needs a real-device check | Unit tests pass (nitro stays under the verifier's speed limit). Screens checked in a local preview at 1672×941, 1366×768, 1024×768 and 390×844. Full e2e against the emulators not re-run here (container has Java 21; firebase-tools needs 25) |
| **Real nganyas, Nairobi city and Garage renders** (14-seat art vans and 33-seat buses extruded from side profiles with wheel arches; painted murals, sticker bombing, cartoon murals, bubble lettering; detail follows rarity: standard plain, rare paint and body kit, epic wraps, chrome rims, whitewalls and roof sound, legendary light bars and emoji LED visor; two new liveries Mtaa Mural (epic, 90 gems) and Purple Reign (legendary, 220 gems); street-level expressway with jacarandas and palms, raised old highway, KICC, Times Tower and other CBD landmarks, balloon and plane; Garage cards show 3D renders from one shared hidden canvas, plus a rarity legend) | Built, needs a real-device check | Unit tests pass. Game and Garage checked in a local preview at 1672×941 and 1366×768. E2E against the emulators not re-run (Java 21 here) |
| **Hatari! Cash Out or Crash** (separate demo crash game, `/play/hatari`): place a demo KSh stake while abiria board at the stage, the player's equipped matatu drives itself through traffic, drifting between lanes and picking up passengers at stages, while a multiplier climbs; cash out (or set an auto cash-out) before it swerves into a car. Crash points come from SHA-256 of a seed whose hash is shown before betting, with a verify button after each round. 18+ confirmation. Demo KSh lives in the browser (10,000 to start, resettable), has no cash value and never touches Shillings or Kibo Gems. Not on leaderboards | Built, demo only | 11 crash-maths tests (house edge 1%, 2x survival ≈ 49.5%), 6 round and autopilot tests. Full rounds (bet, cash-out, crash) checked in a local preview at 1440×900, 1280×720 and 390×844 |
| **Hatari skins** (Kenyan Royal, Lion Pride, Benga Express, Kenya Flag, Mtaani Style, Safari Vibes), drawn on canvas from Charles's Matatu Skins design: neon splash art with KENYA lettering and wildlife, black with green slashes and a golden lion, flag bands with shield and spears, savannah silhouettes, dancers and Benga lettering, white with red and green tags. Lit "Uwanja" windscreen visor. Kept apart from the Nganya Rush garage: not in the shop catalogue, picked from Hatari's own skin panel (saved per browser), free while Hatari uses demo KSh. Hatari's traffic nganyas wear them too. Also fixes the windscreen glass, which was facing into the body | Built | Economy test checks the six stay out of the catalogue and each has a wrap and visor. Rendered through the Garage studio and in Hatari |
| **Hatari doors, boarding and people**: the player's matatu brakes to a stop at each stage, its kerbside sliding door pops out and slides back (lit interior with seats, grab pole and step behind it), the waiting group queues to the door nearest first and climbs in, the door shuts and the conductor knocks before it pulls off. Commuters rebuilt with jointed knees, elbows and ankles, shaped torsos, painted faces (eyes, brows, lips, beards), braids, locs, afros, buns and head wraps, kitenge print dresses, jackets, hoodies, bags and phones | Built | Drive test checks the door only opens at a standstill. Checked in renders: door open and shut, close-ups of faces, boarding at the first stage |
| **Hatari two bets and auto bet**: two bet slots per round, each with its own stake, auto cash-out and an auto bet that re-places the bet every round until switched off or the balance runs short | Built | Round test settles two bets on one round (one auto cash-out, one lost). Checked at 1280×720 and 390×844 |
| **Hatari sound**: own sound engine: four-cylinder turbo diesel built from firing pulses (idle, gear changes, load, turbo whistle, stalls in the crash), tyre squeal, wind and road roar, door rumble and latch, conductor's knock, musical air horn, layered crash (hit, crumpling metal, glass, scraping), city ambience with distant hooting, coins, chip clicks and countdown ticks, through a short outdoor reverb. All synthesised, nothing downloaded | Built | Rendered offline in Chromium to check levels (no clipping) and the spectrum |
| Server-verified scoring, reward caps, anti-replay | Done | 15 validator tests, 4 gameplay tests incl. a full simulated run, 5 handling tests |
| Live ghost players (RTDB, ~8 Hz) | Built | Writes checked by rules tests; not load-tested with many players |
| Mara Guardians, Lamu Traders | Coming Soon pages + waitlist only | `/play/<id>` shows not-found (e2e) |
| Tournaments | Information page only | — |
| M-Pesa STK Push, Stripe Checkout (gem packs) | Code complete, sandbox-only | **Not tested against Daraja or Stripe**: no credentials yet. Unit tests cover phone, timestamp, password and callback parsing |
| Security rules (Firestore, RTDB, Storage) | Done | 20/20 rules tests on the emulators |

## Test results (last run)

- Vitest: game-sdk 15/15, economy 5/5, web 14/14 (handling, gameplay, M-Pesa helpers).
- Rules: 20/20 (Firestore, RTDB, Storage emulators).
- Playwright: 24/24 across 1920×1080, 1366×768, 768×1024, 390×844.
- `next build`: passes (33 routes).

## Known limitations

- **Not deployed.** No Vercel project or Firebase service account has been set up, so
  server routes have only run against the emulators, not against `uwanja-740c3`.
- **Payments untested end to end.** Needs Daraja sandbox and Stripe test keys.
  Live payments are blocked by `PAYMENTS_LIVE_ENABLED`.
- **App Check** is wired but needs a reCAPTCHA Enterprise site key before it can be enforced.
- **Real-device performance is unmeasured.** Testing here used software WebGL (no GPU),
  which runs at 5–10 fps. Presets and device detection are in place; tune them on real
  phones and laptops.
- **Placeholder lobby art.** Hero, card, banner and logo images were cropped from the
  design mockups. Replace them with final art files.
- No notification bell yet: there is no notification data to show.
- Avatars are built from preset parts; image upload to Storage is allowed by the rules
  but has no UI yet.
- A run must be submitted within 16 minutes of starting it (session expiry), so a very
  long pause makes a run unsubmittable.
- Ghost players share one room (`highway-1`) with no matchmaking.
- The equipped livery is read when the run loads; changing it mid-run applies next run.
- **Hatari is demo only and runs in the browser.** The round, the crash point and the
  demo balance all live on the player's device, which is fine for play money but not
  for real money. Before any real-money version: a BCLB licence and legal advice, then
  server-side rounds (seed, timing and settlement on the server, the browser only
  displays), a real wallet with deposit and withdrawal through M-Pesa, ID and age checks,
  deposit and loss limits, self-exclusion, and audit logs.

## Next steps

1. Create the Vercel project and add env vars (see `docs/DEPLOYMENT.md`).
2. Deploy rules and indexes to `uwanja-740c3`; add TTL on `rateLimits` and `rewardCaps`.
3. Daraja sandbox and Stripe test mode, then an end-to-end purchase test.
4. Real-device performance pass on mid-range Android phones.
5. Final art, sound design review, then Mara Guardians design.
