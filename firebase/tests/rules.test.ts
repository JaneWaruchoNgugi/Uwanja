/**
 * Security rules tests. Run with `pnpm --filter @uwanja/firebase test`, which
 * starts the Firestore, Realtime Database and Storage emulators.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, deleteDoc, serverTimestamp, Timestamp } from "firebase/firestore";
import { ref, set, get, serverTimestamp as rtdbNow } from "firebase/database";
import { ref as sref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
let env: RulesTestEnvironment;

const avatar = { skinTone: "#8d5524", outfit: "jacket", outfitColor: "#2bff88", headwear: "cap", accent: "#f5b841" };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-uwanja",
    firestore: { rules: readFileSync(resolve(root, "firestore.rules"), "utf8"), host: "127.0.0.1", port: 8080 },
    database: { rules: readFileSync(resolve(root, "database.rules.json"), "utf8"), host: "127.0.0.1", port: 9000 },
    storage: { rules: readFileSync(resolve(root, "storage.rules"), "utf8"), host: "127.0.0.1", port: 9199 },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.clearDatabase();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = Timestamp.now();
    await setDoc(doc(db, "users/alice"), {
      uid: "alice", username: "alice", displayName: "Alice", avatarUrl: "", avatar, bio: "", email: "a@example.com",
      createdAt: now, lastSeen: now, level: 1, experience: 0, totalGamesPlayed: 0, totalWins: 0, country: "KE", status: "active",
    });
    await setDoc(doc(db, "publicProfiles/alice"), { uid: "alice", username: "alice", displayName: "Alice", avatar, level: 1 });
    await setDoc(doc(db, "wallets/alice"), { uid: "alice", shillings: 250, kiboGems: 0, updatedAt: now });
    await setDoc(doc(db, "wallets/bob"), { uid: "bob", shillings: 10, kiboGems: 0, updatedAt: now });
    await setDoc(doc(db, "transactions/welcome_alice"), { uid: "alice", amount: 250, currency: "shillings", type: "reward", createdAt: now });
    await setDoc(doc(db, "transactions/welcome_bob"), { uid: "bob", amount: 250, currency: "shillings", type: "reward", createdAt: now });
    await setDoc(doc(db, "inventory/alice"), { uid: "alice", equipped: { liveries: "livery-gengetone-glow" } });
    await setDoc(doc(db, "inventory/alice/liveries/livery-gengetone-glow"), { itemId: "livery-gengetone-glow", equipped: true });
    await setDoc(doc(db, "gameSessions/s_alice_000001"), { uid: "alice", gameId: "nganya-rush", status: "active" });
    await setDoc(doc(db, "leaderboards/nganya-rush/entries/alice"), { uid: "alice", bestScore: 1000 });
    await setDoc(doc(db, "paymentTransactions/ref1"), { uid: "alice", status: "pending" });
  });
});

const alice = () => env.authenticatedContext("alice").firestore();
const bob = () => env.authenticatedContext("bob").firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("users", () => {
  it("owner can read own profile, others cannot", async () => {
    await assertSucceeds(getDoc(doc(alice(), "users/alice")));
    await assertFails(getDoc(doc(bob(), "users/alice")));
    await assertFails(getDoc(doc(anon(), "users/alice")));
  });
  it("owner can edit permitted fields", async () => {
    await assertSucceeds(updateDoc(doc(alice(), "users/alice"), { displayName: "Alice W", bio: "Nairobi drifter" }));
    await assertSucceeds(updateDoc(doc(alice(), "users/alice"), { lastSeen: serverTimestamp() }));
  });
  it("owner cannot edit progression, status or username", async () => {
    await assertFails(updateDoc(doc(alice(), "users/alice"), { level: 99 }));
    await assertFails(updateDoc(doc(alice(), "users/alice"), { experience: 1e6 }));
    await assertFails(updateDoc(doc(alice(), "users/alice"), { status: "active", username: "admin" }));
    await assertFails(updateDoc(doc(alice(), "users/alice"), { totalWins: 1000 }));
  });
  it("rejects invalid permitted values", async () => {
    await assertFails(updateDoc(doc(alice(), "users/alice"), { displayName: "x" }));
    await assertFails(updateDoc(doc(alice(), "users/alice"), { avatar: { ...avatar, headwear: "crown" } }));
  });
  it("cannot create or delete profiles from the client", async () => {
    await assertFails(setDoc(doc(bob(), "users/bob"), { uid: "bob" }));
    await assertFails(deleteDoc(doc(alice(), "users/alice")));
  });
  it("cannot edit another player's public profile", async () => {
    await assertFails(updateDoc(doc(bob(), "publicProfiles/alice"), { displayName: "Hacked" }));
    await assertSucceeds(updateDoc(doc(alice(), "publicProfiles/alice"), { displayName: "Alice W" }));
    await assertFails(updateDoc(doc(alice(), "publicProfiles/alice"), { level: 50 }));
  });
});

describe("wallets and transactions", () => {
  it("players cannot modify their balances", async () => {
    await assertSucceeds(getDoc(doc(alice(), "wallets/alice")));
    await assertFails(updateDoc(doc(alice(), "wallets/alice"), { shillings: 1_000_000 }));
    await assertFails(updateDoc(doc(alice(), "wallets/alice"), { kiboGems: 5000 }));
    await assertFails(setDoc(doc(alice(), "wallets/alice"), { uid: "alice", shillings: 9, kiboGems: 9999 }));
  });
  it("players cannot read another wallet", async () => {
    await assertFails(getDoc(doc(alice(), "wallets/bob")));
  });
  it("players read only their own transactions and cannot write any", async () => {
    await assertSucceeds(getDocs(query(collection(alice(), "transactions"), where("uid", "==", "alice"))));
    await assertFails(getDocs(collection(alice(), "transactions")));
    await assertFails(getDoc(doc(alice(), "transactions/welcome_bob")));
    await assertFails(setDoc(doc(alice(), "transactions/fake"), { uid: "alice", amount: 99999, currency: "kiboGems" }));
    await assertFails(updateDoc(doc(alice(), "transactions/welcome_alice"), { amount: 1e6 }));
    await assertFails(deleteDoc(doc(alice(), "transactions/welcome_alice")));
  });
});

describe("inventory", () => {
  it("is private and server-written", async () => {
    await assertSucceeds(getDoc(doc(alice(), "inventory/alice/liveries/livery-gengetone-glow")));
    await assertFails(getDoc(doc(bob(), "inventory/alice/liveries/livery-gengetone-glow")));
    await assertFails(setDoc(doc(alice(), "inventory/alice/liveries/livery-kibo-gold"), { itemId: "livery-kibo-gold", equipped: true }));
    await assertFails(updateDoc(doc(alice(), "inventory/alice"), { equipped: { liveries: "livery-kibo-gold" } }));
  });
});

describe("sessions, leaderboards, payments", () => {
  it("players cannot write scores or sessions directly", async () => {
    await assertFails(setDoc(doc(alice(), "leaderboards/nganya-rush/entries/alice"), { uid: "alice", bestScore: 9e9 }));
    await assertFails(updateDoc(doc(alice(), "gameSessions/s_alice_000001"), { status: "submitted", verifiedScore: 1e9 }));
    await assertFails(setDoc(doc(alice(), "gameSessions/mine"), { uid: "alice" }));
  });
  it("leaderboards are public, sessions are owner-only", async () => {
    await assertSucceeds(getDoc(doc(anon(), "leaderboards/nganya-rush/entries/alice")));
    await assertSucceeds(getDoc(doc(alice(), "gameSessions/s_alice_000001")));
    await assertFails(getDoc(doc(bob(), "gameSessions/s_alice_000001")));
  });
  it("payment records are owner-read-only", async () => {
    await assertSucceeds(getDoc(doc(alice(), "paymentTransactions/ref1")));
    await assertFails(getDoc(doc(bob(), "paymentTransactions/ref1")));
    await assertFails(updateDoc(doc(alice(), "paymentTransactions/ref1"), { status: "completed" }));
  });
  it("server-internal collections are closed", async () => {
    await assertFails(getDoc(doc(alice(), "rateLimits/x")));
    await assertFails(setDoc(doc(alice(), "stripeEvents/evt_1"), { ok: true }));
    await assertFails(getDoc(doc(alice(), "somethingElse/x")));
  });
});

describe("period leaderboards and waitlist", () => {
  it("period boards are public read, never client-written", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "leaderboards/nganya-rush/periods/d-20261218/entries/alice"), { uid: "alice", bestScore: 10 });
    });
    await assertSucceeds(getDoc(doc(anon(), "leaderboards/nganya-rush/periods/d-20261218/entries/alice")));
    await assertFails(setDoc(doc(alice(), "leaderboards/nganya-rush/periods/d-20261218/entries/alice"), { uid: "alice", bestScore: 1e9 }));
  });
  it("players can join a Coming Soon waitlist only as themselves", async () => {
    const path = "gameWaitlist/mara-guardians/subscribers/alice";
    await assertSucceeds(setDoc(doc(alice(), path), { uid: "alice", createdAt: serverTimestamp() }));
    await assertSucceeds(getDoc(doc(alice(), path)));
    await assertFails(getDoc(doc(bob(), path)));
    await assertFails(setDoc(doc(bob(), "gameWaitlist/mara-guardians/subscribers/alice"), { uid: "alice", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(alice(), "gameWaitlist/nganya-rush/subscribers/alice"), { uid: "alice", createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(alice(), "gameWaitlist/lamu-traders/subscribers/alice"), { uid: "alice", createdAt: serverTimestamp(), vip: true }));
    await assertSucceeds(deleteDoc(doc(alice(), path)));
  });
});

describe("realtime database", () => {
  const presence = { username: "alice", online: true, joinedAt: rtdbNow(), lastSeen: rtdbNow() };
  it("players can only write their own presence and state", async () => {
    const db = env.authenticatedContext("alice").database();
    await assertSucceeds(set(ref(db, "presence/nganya-rush/highway-1/alice"), presence));
    await assertFails(set(ref(db, "presence/nganya-rush/highway-1/bob"), presence));
    await assertSucceeds(set(ref(db, "players/nganya-rush/highway-1/alice"), { x: 1, y: 0.5, z: -120, r: 0, v: 30, t: rtdbNow(), livery: "x", username: "alice" }));
    await assertFails(set(ref(db, "players/nganya-rush/highway-1/bob"), { x: 1, y: 0.5, z: -120, r: 0, v: 30, t: rtdbNow() }));
  });
  it("rejects out-of-range or extra fields", async () => {
    const db = env.authenticatedContext("alice").database();
    await assertFails(set(ref(db, "players/nganya-rush/highway-1/alice"), { x: 1, y: 0, z: -120, r: 0, v: 500, t: rtdbNow() }));
    await assertFails(set(ref(db, "presence/nganya-rush/highway-1/alice"), { ...presence, admin: true }));
  });
  it("requires auth to read rooms; live leaderboards are server-written", async () => {
    await assertFails(get(ref(env.unauthenticatedContext().database(), "players/nganya-rush/highway-1")));
    await assertSucceeds(get(ref(env.authenticatedContext("bob").database(), "players/nganya-rush/highway-1")));
    await assertFails(set(ref(env.authenticatedContext("bob").database(), "liveLeaderboards/nganya-rush/bob"), 1e9));
  });
});

describe("storage", () => {
  it("allows small avatar images only to their owner", async () => {
    const st = env.authenticatedContext("alice").storage();
    const png = new Uint8Array([137, 80, 78, 71]);
    await assertSucceeds(uploadBytes(sref(st, "avatars/alice/me.png"), png, { contentType: "image/png" }));
    await assertFails(uploadBytes(sref(st, "avatars/bob/me.png"), png, { contentType: "image/png" }));
    await assertFails(uploadBytes(sref(st, "avatars/alice/run.js"), png, { contentType: "text/javascript" }));
    await assertFails(uploadBytes(sref(st, "public/games/x.png"), png, { contentType: "image/png" }));
  });
});
