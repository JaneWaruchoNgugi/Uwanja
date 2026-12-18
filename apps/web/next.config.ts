import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
];

/**
 * Public client settings may be named either NEXT_PUBLIC_<NAME> (Next.js
 * default) or NEXT_<NAME>, the names used in the Vercel project. Vercel won't
 * let a variable marked Sensitive carry the NEXT_PUBLIC_ prefix. Whichever is
 * set is inlined into the browser bundle at build time under the
 * NEXT_PUBLIC_ name the code reads. Only public values belong here: the
 * Firebase web config is meant to be visible in every browser.
 */
const PUBLIC_ALIASES: Record<string, string[]> = {
  NEXT_PUBLIC_FIREBASE_API_KEY: ["NEXT_FIREBASE_API_KEY"],
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: ["NEXT_FIREBASE_AUTH_DOMAIN"],
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: ["NEXT_FIREBASE_PROJECT_ID"],
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: ["NEXT_FIREBASE_STORAGE_BUCKET"],
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: ["NEXT_FIREBASE_MESSAGING_SENDER_ID"],
  NEXT_PUBLIC_FIREBASE_APP_ID: ["NEXT_FIREBASE_APP_ID"],
  NEXT_PUBLIC_FIREBASE_DATABASE_URL: ["NEXT_FIREBASE_DATABASE_URL"],
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: ["NEXT_FIREBASE_MEASUREMENT_ID"],
  NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY: ["NEXT_FIREBASE_APPCHECK_SITE_KEY"],
  NEXT_PUBLIC_APP_URL: ["NEXT_APP_URL", "EXT_APP_URL"],
};

function publicEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, aliases] of Object.entries(PUBLIC_ALIASES)) {
    const value = [name, ...aliases].map((k) => process.env[k]?.trim()).find(Boolean);
    if (value) out[name] = value;
  }
  return out;
}

const nextConfig: NextConfig = {
  env: publicEnv(),
  cacheComponents: true,
  partialPrefetching: true,
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@uwanja/shared-types", "@uwanja/game-sdk", "@uwanja/economy"],
  serverExternalPackages: ["firebase-admin"],
  turbopack: {
    root: path.join(__dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
