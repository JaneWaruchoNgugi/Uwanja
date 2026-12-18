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
function init(): App {
  if (getApps().length) return getApp();
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const databaseURL = process.env.FIREBASE_DATABASE_URL || process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || undefined;
  const usingEmulators = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);

  if (usingEmulators) {
    return initializeApp({ projectId, databaseURL });
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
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

/** True when the server has enough configuration to talk to Firebase. */
export function isAdminConfigured(): boolean {
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return Boolean(projectId && ((process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE));
}
