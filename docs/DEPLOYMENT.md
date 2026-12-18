# Deploying to Vercel

## 1. Firebase project (`uwanja-740c3`)

1. **Authentication**: enable Email/Password and Google. Add the Vercel domain(s)
   under Authentication → Settings → Authorized domains.
2. **Firestore**, **Realtime Database** and **Storage**: create them, then deploy
   rules and indexes from the repo:
   ```bash
   cd firebase && npx firebase deploy --only firestore:rules,firestore:indexes,database,storage --project uwanja-740c3
   ```
   Or without a local Firebase login: add the repository secret
   `FIREBASE_SERVICE_ACCOUNT` (the whole service-account JSON file) under GitHub →
   Settings → Secrets and variables → Actions, then run **Actions → Deploy Firebase
   rules → Run workflow**. If it fails with a permission error, give that service
   account the **Firebase Admin** role in Google Cloud IAM. Storage rules need a
   Cloud Storage bucket, which new projects only get on the Blaze plan.
3. **TTL policies** (Firestore → TTL): add `expiresAt` on the `rateLimits` and
   `rewardCaps` collection groups so old counters are deleted automatically.
4. **App Check**: register the web app with reCAPTCHA Enterprise, put the site key
   in `NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY`, watch the App Check metrics, then
   set `APP_CHECK_ENFORCE=true`.
5. **Service account**: Project settings → Service accounts → Generate new private
   key. Put `client_email` and `private_key` into Vercel env vars (step 2). Do not
   commit the JSON file or paste it anywhere else.

## 2. Vercel project

- Import the GitHub repository. Set **Root Directory** to `apps/web`; Vercel
  detects Next.js and pnpm. Keep "Include files outside the root directory" on
  (the app uses the workspace packages).
- Node.js must be 22.x or newer. `apps/web/package.json` pins `"engines": { "node": "22.x" }`,
  which overrides the project's Node setting. On Node 20 the server crashes with
  `ERR_REQUIRE_ESM` from `jwks-rsa`/`jose`, because firebase-admin's dependencies are ESM-only.
- Add every variable from `.env.example` for Production and Preview.
  `FIREBASE_PRIVATE_KEY` can be pasted with real line breaks or with `\n`, with or without
  surrounding quotes. Instead of the three `FIREBASE_*` key values you can set
  `FIREBASE_SERVICE_ACCOUNT` to the whole downloaded key file. If sign-up says the server
  can't read a variable, the message names exactly which one is missing.
- Set `NEXT_PUBLIC_APP_URL` to the deployed origin.
- The public Firebase values can also be named without `PUBLIC_` (`NEXT_FIREBASE_API_KEY`,
  `NEXT_APP_URL`, and so on). `next.config.ts` maps them at build time. Public values
  are inlined at build, so redeploy after changing any of them.

## 3. Payments

Start with sandbox credentials only:

- **M-Pesa**: Daraja sandbox app, shortcode `174379`, the sandbox passkey,
  `MPESA_CALLBACK_URL=https://<domain>/api/payments/mpesa/callback`, and a random
  `MPESA_CALLBACK_SECRET` (24+ characters).
- **Stripe**: test keys; add a webhook endpoint for
  `https://<domain>/api/payments/stripe/webhook` with events
  `checkout.session.completed`, `checkout.session.async_payment_succeeded` and
  `checkout.session.async_payment_failed`, and copy its signing secret.

Live payments stay blocked until `PAYMENTS_LIVE_ENABLED=true`. Only set it after
the merchant account, legal review (consumer protection, refunds, data
protection) and end-to-end testing are complete, and with the owner's explicit
approval.
