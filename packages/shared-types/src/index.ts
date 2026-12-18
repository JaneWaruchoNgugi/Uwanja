/**
 * @uwanja/shared-types
 *
 * Domain types shared by the platform UI, the trusted server (Next.js route
 * handlers) and the games. Timestamps are typed structurally so the same types
 * work with the Firebase client SDK and the Admin SDK.
 */

/** Structural stand-in for both client and admin Firestore Timestamps. */
export interface TimestampLike {
  toMillis(): number;
}

export type UserStatus = "active" | "suspended";

export interface AvatarConfig {
  skinTone: string;
  outfit: string;
  outfitColor: string;
  headwear: "none" | "cap" | "kofia" | "beanie";
  accent: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  avatar: AvatarConfig;
  bio: string;
  email: string;
  createdAt: TimestampLike;
  lastSeen: TimestampLike;
  level: number;
  experience: number;
  totalGamesPlayed: number;
  totalWins: number;
  country: "KE";
  status: UserStatus;
}

/** Fields a player may change on their own profile. Everything else is server-owned. */
export const EDITABLE_PROFILE_FIELDS = ["displayName", "bio", "avatar", "avatarUrl", "lastSeen"] as const;
export type EditableProfileField = (typeof EDITABLE_PROFILE_FIELDS)[number];

export type Currency = "shillings" | "kiboGems";

export interface Wallet {
  uid: string;
  shillings: number;
  kiboGems: number;
  updatedAt: TimestampLike;
}

export type TransactionType = "earn" | "purchase" | "refund" | "reward";
export type TransactionStatus = "completed" | "reversed";

export interface WalletTransaction {
  transactionId: string;
  uid: string;
  type: TransactionType;
  currency: Currency;
  /** Signed amount: positive credits, negative debits. */
  amount: number;
  /** Balance of `currency` immediately after this transaction. */
  balanceAfter: number;
  reference: string;
  description: string;
  status: TransactionStatus;
  createdAt: TimestampLike;
}

export type InventoryCategory = "vehicles" | "cosmetics" | "accessories" | "liveries" | "unlockables";

export interface InventoryItem {
  itemId: string;
  type: InventoryCategory;
  ownedAt: TimestampLike;
  equipped: boolean;
  metadata: Record<string, unknown>;
}

export interface InventoryRoot {
  uid: string;
  equipped: Partial<Record<InventoryCategory, string>>;
  updatedAt: TimestampLike;
}

export type GameStatus = "available" | "coming-soon";

export interface GameSessionDoc {
  sessionId: string;
  uid: string;
  gameId: string;
  seed: number;
  status: "active" | "submitted" | "rejected" | "expired";
  startedAt: TimestampLike;
  expiresAt: TimestampLike;
  submittedAt?: TimestampLike;
  verifiedScore?: number;
  rewardShillings?: number;
  rejectionReason?: string;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  displayName: string;
  avatar?: AvatarConfig | null;
  bestScore: number;
  bestSessionId: string;
  updatedAt: TimestampLike;
}

export type PaymentProvider = "mpesa" | "stripe";
export type PaymentStatus = "pending" | "processing" | "completed" | "failed" | "cancelled";

export interface PaymentTransaction {
  reference: string;
  uid: string;
  provider: PaymentProvider;
  packId: string;
  gems: number;
  amountMinor: number;
  currency: "KES" | "USD";
  status: PaymentStatus;
  idempotencyKey: string;
  providerReference: string | null;
  failureReason: string | null;
  createdAt: TimestampLike;
  updatedAt: TimestampLike;
}

/** Realtime Database shapes (transient multiplayer state). */
export interface RtdbPresence {
  username: string;
  online: true;
  joinedAt: number | object;
  lastSeen: number | object;
}

export interface RtdbPlayerState {
  /** Position in metres. */
  x: number;
  y: number;
  z: number;
  /** Yaw in radians. */
  r: number;
  /** Forward speed m/s. */
  v: number;
  livery: string;
  username: string;
  t: number | object;
}

/** Standard JSON error envelope returned by every API route. */
export interface ApiError {
  error: { code: string; message: string };
}
