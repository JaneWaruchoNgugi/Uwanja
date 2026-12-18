"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import type { InventoryRoot, UserProfile, Wallet } from "@uwanja/shared-types";
import { firebaseClient } from "@/lib/firebase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { api, ApiRequestError } from "@/lib/api/client";

type Status = "loading" | "signed-out" | "bootstrapping" | "ready" | "error" | "unconfigured";

interface AuthState {
  status: Status;
  user: User | null;
  profile: UserProfile | null;
  wallet: Wallet | null;
  inventory: InventoryRoot | null;
  error: string | null;
  register(input: { email: string; password: string; username: string; displayName: string }): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  retryBootstrap(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** Friendly copy for Firebase Auth error codes. */
export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "That email and password don't match an account.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/email-already-in-use": "An account already uses that email. Sign in instead.",
    "auth/weak-password": "Use a password with at least 8 characters.",
    "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
    "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
    "auth/network-request-failed": "No connection to the sign-in service. Check your network.",
    "auth/operation-not-allowed": "This sign-in method is not enabled for the project yet.",
    "auth/unauthorized-domain": "This domain is not authorised for Google sign-in in Firebase.",
  };
  return map[code] ?? (err instanceof Error ? err.message : "Something went wrong.");
}

/**
 * Plain-language copy for failures after sign-in succeeded (profile setup or the live profile listener),
 * naming the deployment step that fixes it.
 */
export function setupErrorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) {
    if (err.code === "server_not_configured")
      return "You're signed in, but the server can't create your profile yet: its Firebase Admin credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) aren't set on this deployment.";
    if (err.code === "rate_limited") return "Too many attempts to set up your profile. Wait a few minutes and try again.";
    return err.message;
  }
  const code = (err as { code?: string })?.code ?? "";
  if (code === "permission-denied")
    return "You're signed in, but the database refused to load your profile. The Firestore security rules may not be deployed yet.";
  if (code === "failed-precondition" || code === "not-found")
    return "You're signed in, but the Firestore database for this project isn't set up yet.";
  if (code === "unavailable") return "You're signed in, but the database can't be reached. Check your connection and try again.";
  return err instanceof Error ? err.message : "Something went wrong while setting up your profile.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(isFirebaseConfigured ? "loading" : "unconfigured");
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [inventory, setInventory] = useState<InventoryRoot | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Username chosen on the register form, used by the first bootstrap call. */
  const pendingUsername = useRef<{ username: string; displayName: string } | null>(null);

  const bootstrap = useCallback(async () => {
    setStatus("bootstrapping");
    setError(null);
    try {
      await api("/api/profile/bootstrap", { body: pendingUsername.current ?? {} });
      pendingUsername.current = null;
    } catch (e) {
      setError(setupErrorMessage(e));
      setStatus("error");
    }
  }, []);

  // Auth state
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb) return;
    return onAuthStateChanged(fb.auth, (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setWallet(null);
        setInventory(null);
        setStatus("signed-out");
      } else {
        setStatus((s) => (s === "ready" ? s : "loading"));
      }
    });
  }, []);

  // Live profile, wallet and inventory listeners (read-only on the client).
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user) return;
    let bootstrapped = false;
    const unsubs = [
      onSnapshot(
        doc(fb.db, "users", user.uid),
        (snap) => {
          if (!snap.exists()) {
            if (!bootstrapped) {
              bootstrapped = true;
              void bootstrap();
            }
            return;
          }
          setProfile(snap.data() as UserProfile);
          setStatus("ready");
        },
        (e) => {
          setError(setupErrorMessage(e));
          setStatus("error");
        },
      ),
      onSnapshot(doc(fb.db, "wallets", user.uid), (snap) => setWallet(snap.exists() ? (snap.data() as Wallet) : null), () => setWallet(null)),
      onSnapshot(doc(fb.db, "inventory", user.uid), (snap) => setInventory(snap.exists() ? (snap.data() as InventoryRoot) : null), () => setInventory(null)),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user, bootstrap]);

  // Presence heartbeat for lastSeen (a permitted profile field).
  useEffect(() => {
    const fb = firebaseClient();
    if (!fb || !user || status !== "ready") return;
    const touch = () => updateDoc(doc(fb.db, "users", user.uid), { lastSeen: serverTimestamp() }).catch(() => undefined);
    void touch();
    const id = window.setInterval(touch, 5 * 60_000);
    return () => window.clearInterval(id);
  }, [user, status]);

  const value = useMemo<AuthState>(
    () => ({
      status,
      user,
      profile,
      wallet,
      inventory,
      error,
      async register({ email, password, username, displayName }) {
        const fb = firebaseClient();
        if (!fb) throw new Error("Firebase is not configured.");
        pendingUsername.current = { username, displayName };
        const cred = await createUserWithEmailAndPassword(fb.auth, email, password);
        await updateProfile(cred.user, { displayName });
      },
      async signIn(email, password) {
        const fb = firebaseClient();
        if (!fb) throw new Error("Firebase is not configured.");
        await signInWithEmailAndPassword(fb.auth, email, password);
      },
      async signInWithGoogle() {
        const fb = firebaseClient();
        if (!fb) throw new Error("Firebase is not configured.");
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithPopup(fb.auth, provider);
      },
      async signOut() {
        const fb = firebaseClient();
        if (fb) await fbSignOut(fb.auth);
      },
      retryBootstrap: bootstrap,
    }),
    [status, user, profile, wallet, inventory, error, bootstrap],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
