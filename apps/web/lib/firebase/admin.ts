import "server-only";

import { cert, getApp, getApps, initializeApp, applicationDefault, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getDatabase } from "firebase-admin/database";
import { getAppCheck } from "firebase-admin/app-check";

/**
 * Firebase Admin SDK for trusted server code (route handlers only).
 *
 * Admin SDK calls BYPASS Firestore/RTDB security rules, so every caller must
 * check authorization itself (see lib/auth/server.ts).
 *
 * Credentials, in order of preference:
 *  1. Emulators (FIRESTORE_EMULATOR_HOST etc. set) — no credentials needed.
 *  2. FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY service-account values (Vercel).
 *  3. Application Default Credentials (Cloud Run / GCP / local gcloud login).
 */
/** First non-empty value among the given env var names. */
function envFirst(...names: string[]): string | undefined {
  for (const name of names) {
    const v = process.env[name]?.trim();
    if (v) return v;
  }
  return undefined;
}

/** Strips quotes a dashboard paste may keep and turns literal "\\n" into line breaks. */
function cleanPrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) key = key.slice(1, -1);
  return key.replace(/\\n/g, "\n");
}

interface ServiceAccountEnv {
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
}

/**
 * Service-account values from the environment. Accepts FIREBASE_PROJECT_ID /
 * FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY (also with a NEXT_ prefix, as
 * some Vercel setups name them), or the whole downloaded key file as
 * FIREBASE_SERVICE_ACCOUNT.
 */
function serviceAccountEnv(): ServiceAccountEnv {
  let fromJson: ServiceAccountEnv = {};
  const json = envFirst("FIREBASE_SERVICE_ACCOUNT", "NEXT_FIREBASE_SERVICE_ACCOUNT");
  if (json) {
    try {
      const sa = JSON.parse(json) as { project_id?: string; client_email?: string; private_key?: string };
      fromJson = { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: sa.private_key };
    } catch {
      // Ignored: missingAdminEnv() reports it as unusable.
    }
  }
  return {
    projectId:
      envFirst("FIREBASE_PROJECT_ID", "NEXT_FIREBASE_PROJECT_ID") ?? fromJson.projectId ?? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    clientEmail: envFirst("FIREBASE_CLIENT_EMAIL", "NEXT_FIREBASE_CLIENT_EMAIL") ?? fromJson.clientEmail,
    privateKey: cleanPrivateKey(envFirst("FIREBASE_PRIVATE_KEY", "NEXT_FIREBASE_PRIVATE_KEY") ?? fromJson.privateKey),
  };
}

function init(): App {
  if (getApps().length) return getApp();
  const { projectId, clientEmail, privateKey } = serviceAccountEnv();
  const databaseURL = process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || undefined;
  const usingEmulators = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

  if (usingEmulators) {
    return initializeApp({ projectId, databaseURL });
  }

  if (clientEmail && privateKey && projectId) {
    return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId, databaseURL });
  }
  return initializeApp({ credential: applicationDefault(), projectId, databaseURL });
}

export function adminApp(): App {
  return init();
}

export const adminAuth = () => getAuth(init());
export const adminDb = () => getFirestore(init());
export const adminRtdb = () => getDatabase(init());
export const adminAppCheck = () => getAppCheck(init());

/**
 * Names of the server settings that are missing (never their values), so the
 * "not configured" error can say exactly what to add. Empty when configured.
 */
export function missingAdminEnv(): string[] {
  if (process.env.FIRESTORE_EMULATOR_HOST) return [];
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE) return [];
  const { projectId, clientEmail, privateKey } = serviceAccountEnv();
  const missing: string[] = [];
  if (!projectId) missing.push("FIREBASE_PROJECT_ID");
  if (!clientEmail) missing.push("FIREBASE_CLIENT_EMAIL");
  if (!privateKey) missing.push("FIREBASE_PRIVATE_KEY");
  else if (!privateKey.includes("BEGIN PRIVATE KEY")) missing.push("FIREBASE_PRIVATE_KEY (value is not a PEM private key)");
  return missing;
}

/** True when the server has enough configuration to talk to Firebase. */
export function isAdminConfigured(): boolean {
  return missingAdminEnv().length === 0;
}
