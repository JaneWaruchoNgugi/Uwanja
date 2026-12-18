# Game engine and SDK

Every Uwanja game implements the contract in `packages/game-sdk/src/game.ts` and
ships a manifest (title, genres, artwork, status, controls). A game:

- gets the player's identity, equipped items and a server-issued session;
- reports gameplay **events** (ids and times), never amounts or scores;
- provides a pure validator and scorer that the server runs on submission;
- never touches the wallet or leaderboards directly.

Only games whose manifest says `available` and that are registered in
`apps/web/games/engine/GameRegistry.ts` can be launched at `/play/[gameId]`.
Coming Soon games are catalogue entries only.

## Rendering stack

Three.js r187 through React Three Fiber 9, physics with `@react-three/rapier`
(Rapier WASM), post-processing with `@react-three/postprocessing`. The play route
is client-only (`next/dynamic` with `ssr: false`), so Three.js and Rapier load
only when a game starts.

**WebGPU** is detected and reported by `detectDevice()` but not used: the game
renders with WebGL2 everywhere so behaviour and visuals are the same on every
device. A WebGPU renderer can be added later as an opt-in enhancement.

### Quality presets (`games/engine/PerformanceManager.ts`)

| Preset | Pixel ratio | Shadows | Bloom | Ambient occlusion | Traffic | City rows |
| --- | --- | --- | --- | --- | --- | --- |
| Low | 0.6–1 | off | off | off | 8 | 1 |
| Medium | 0.8–1.25 | off | on | off | 11 | 2 |
| High | 1–1.75 | 2048 | on | off | 14 | 3 |
| Ultra | 1–2 | 4096 | on | N8AO | 16 | 3 |

The default comes from the device (GPU string, cores, memory, touch) and the
player can change it from the pause menu; the choice is saved in localStorage.

## Nganya Rush

`apps/web/games/nganya-rush/`

| Folder | Contents |
| --- | --- |
| `runtime.ts`, `context.ts` | Mutable per-run state shared by the scene and HUD; HUD reads a throttled snapshot via `useSyncExternalStore`. |
| `physics/handling.ts` | Pure arcade handling (accel, braking, steering, grip, drift). Unit tested. |
| `systems/gameplay.ts` | Pure rules: coins, passenger stages, drift zones, beat gates, crashes, live score. Unit tested against the server validator. |
| `systems/feedback.ts`, `systems/input.ts` | Sounds, toasts, horn judgement, keyboard controls. |
| `vehicles/` | Procedural matatu (canvas livery from the catalogue) and the player's Rapier body. |
| `traffic/` | Kinematic traffic pool with lane speeds and car-following. |
| `environments/` | Expressway deck, barriers, piers, street lights, instanced city with a window shader, sky, skyline, hills, canvas textures. |
| `passengers/` | Stage shelters, kiosks, waiting passengers, pickup bays. |
| `scenes/` | Scene composition, chase camera, track objects, ghost players. |
| `hud/` | HUD, touch controls, pause menu, results. |

**Frame order.** Physics runs at a fixed 60 Hz with `updatePriority={-50}`, so
the chase camera (priority 0) always reads this frame's interpolated car
position, and the effect composer renders at priority 1. Gameplay rules run
in `useAfterPhysicsStep` on the same fixed clock that timestamps events.

**Rhythm.** The soundtrack is synthesised with Web Audio (`AudioManager`, 112
BPM, original). Horn presses are judged against the audio clock, so what the
player hears is what they are judged on: Perfect within 70 ms, Good within 150 ms.

**Multiplayer.** Players in room `highway-1` see each other as translucent ghost
matatus. Each client writes only its own `players/…/{uid}` node at about 8 Hz;
ghosts have no collisions and no effect on anyone's score.

**Route visibility.** With Cache Components, Next.js may hide a route with React
`<Activity>`; effects then clean up. The game pauses itself and releases audio,
and the player resumes from the pause menu.

## Adding a game

1. Add the manifest to `games/engine/catalog.ts` with `status: "coming-soon"`.
2. Put deterministic layout, events, scorer and validator in `packages/game-sdk`.
3. Build the client under `apps/web/games/<id>/` and register it in
   `GameRegistry.ts` and `app/play/[gameId]/PlayClient.tsx`.
4. Teach `lib/server/sessions.ts` to validate and score the new game.
5. Flip the manifest to `available` only when all of the above are tested.
