"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectDatabaseEmulator, getDatabase, type Database } from "firebase/database";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken, type AppCheck } from "firebase/app-check";
import { appCheckSiteKey, emulatorHost, firebaseConfig, isFirebaseConfigured, useEmulators } from "./config";

interface ClientServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  rtdb: Database | null;
  storage: FirebaseStorage;
  appCheck: AppCheck | null;
}

let services: ClientServices | null = null;

/**
 * Lazily initialises the Firebase client SDK in the browser. Returns null when
 * Firebase is not configured so the UI can show setup guidance instead of
 * crashing or inventing data.
 */
export function firebaseClient(): ClientServices | null {
  if (typeof window === "undefined" || !isFirebaseConfigured) return null;
  if (services) return services;

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

  let appCheck: AppCheck | null = null;
  if (appCheckSiteKey && !useEmulators) {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }

  const auth = getAuth(app);
  void setPersistence(auth, browserLocalPersistence);
  const db = getFirestore(app);
  const rtdb = firebaseConfig.databaseURL || useEmulators ? getDatabase(app) : null;
  const storage = getStorage(app);

  if (useEmulators) {
    connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    connectFirestoreEmulator(db, emulatorHost, 8080);
    if (rtdb) connectDatabaseEmulator(rtdb, emulatorHost, 9000);
    connectStorageEmulator(storage, emulatorHost, 9199);
  }

  services = { app, auth, db, rtdb, storage, appCheck };
  return services;
}

/** App Check token for server calls, or null when App Check is not enabled. */
export async function appCheckToken(): Promise<string | null> {
  const s = firebaseClient();
  if (!s?.appCheck) return null;
  try {
    return (await getToken(s.appCheck, false)).token;
  } catch {
    return null;
  }
}
