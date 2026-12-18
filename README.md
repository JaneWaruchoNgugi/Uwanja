# Uwanja

Uwanja is a Kenyan 3D browser gaming hub: play, create, belong. The first game
is **Nganya Rush: Nairobi Drift**, an arcade matatu racer on a night-time Nairobi
expressway. Pick up passengers at the stages, hoot on the beat at the gates,
drift through the orange zones, and race to Kencom.

- Next.js 16 (App Router) + TypeScript, Tailwind CSS, shadcn-style components
- Three.js / React Three Fiber / Rapier for the game
- Firebase only: Auth, Firestore, Realtime Database, Storage, Admin SDK, App Check
- Two currencies: **Shillings** (earned by playing) and **Kibo Gems** (bought
  through M-Pesa or card). There is no cash-out and no gambling.

## Quick start

```bash
pnpm install
cp .env.example apps/web/.env.local
```

Then follow [docs/INSTALLATION.md](docs/INSTALLATION.md) to run against the
Firebase emulators.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): trust boundaries, data model, ledger, anti-cheat, payments
- [API](docs/API.md)
- [Game engine and SDK](docs/GAME_ENGINE.md)
- [Installation](docs/INSTALLATION.md)
- [Deploying to Vercel](docs/DEPLOYMENT.md)
- [Milestones](docs/MILESTONES.md)
- [Project status and known limitations](PROJECT_STATUS.md)
