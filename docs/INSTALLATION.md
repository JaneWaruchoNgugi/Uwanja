# Installation and local development

Requirements: Node.js 22+, pnpm 10, Java 25 (firebase-tools 16 needs it for the
emulators), and Chrome for end-to-end tests.

```bash
pnpm install
cp .env.example apps/web/.env.local   # fill in the public Firebase web config
```

## Run against the Firebase emulators (recommended)

No real project or credentials are needed. In one terminal:

```bash
cd firebase
npx firebase emulators:start --project demo-uwanja --only auth,firestore,database,storage
```

In another, start the app with emulator settings (these override `.env.local`):

```bash
cd apps/web
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true \
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-uwanja \
NEXT_PUBLIC_FIREBASE_API_KEY=demo-key \
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-uwanja.firebaseapp.com \
NEXT_PUBLIC_FIREBASE_DATABASE_URL="http://127.0.0.1:9000?ns=demo-uwanja" \
FIREBASE_PROJECT_ID=demo-uwanja \
FIREBASE_DATABASE_URL="http://127.0.0.1:9000?ns=demo-uwanja" \
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 \
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000 \
FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199 \
pnpm dev
```

Open http://localhost:3000, register, and play.

## Checks

| Command | What it runs |
| --- | --- |
| `pnpm typecheck` | `tsc --noEmit` in every package |
| `pnpm lint` | ESLint (Next.js, React Compiler rules) |
| `pnpm test` | Vitest in every package, including the security rules tests (which start their own emulators, so stop any running ones first) |
| `pnpm --filter @uwanja/firebase test` | Security rules tests only |
| `pnpm build` | Production build |
| `cd apps/web && E2E_BASE_URL=http://localhost:3000 CHROME_PATH=/usr/bin/google-chrome pnpm test:e2e` | Playwright at 1920×1080, 1366×768, 768×1024 and 390×844, against a running emulator-backed dev server |

Screenshots from each e2e test are attached to the HTML report in
`apps/web/playwright-report/`.
