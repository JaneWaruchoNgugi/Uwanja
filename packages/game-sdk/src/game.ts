/**
 * The contract every Uwanja game implements.
 *
 * The platform owns identity, wallet, inventory and score submission. A game
 * receives a read-only `GameContext` and reports gameplay through
 * `GameSessionReporter`; it never touches the wallet directly.
 */

export type GameAvailability = "available" | "coming-soon";

export interface GameManifest {
  id: string;
  title: string;
  tagline: string;
  /** One-line pitch for cards. */
  summary: string;
  description: string;
  category: string;
  genres: string[];
  thumbnail: string;
  heroImage: string;
  status: GameAvailability;
  releaseDate: string;
  accent: string;
  /** Up to four short mission / feature previews shown on the game page. */
  previews: { title: string; body: string }[];
  controls?: { action: string; keys: string }[];
  multiplayer: "solo" | "shared-world" | "co-op";
  /** False for games without a score leaderboard (e.g. demo crash rounds). Default true. */
  ranked?: boolean;
  minPlayers: number;
  maxPlayers: number;
}

export interface UwanjaGame extends GameManifest {
  load(): Promise<void>;
  start(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export interface PlayerIdentity {
  uid: string;
  username: string;
  displayName: string;
}

export type QualityPreset = "low" | "medium" | "high" | "ultra";

export interface GameContext {
  player: PlayerIdentity;
  quality: QualityPreset;
  /** Equipped cosmetics, by inventory category. Read-only. */
  equipped: Record<string, string | undefined>;
  /** Server-issued session. Games never create sessions themselves. */
  session: { sessionId: string; seed: number; startedAt: number };
  muted: boolean;
}

export interface GameSessionReporter {
  /** Append a gameplay event; the platform forwards events to the server at the end of the run. */
  record(event: unknown): void;
  /** Called when the run ends; the platform submits the session for verification. */
  finish(summary: { durationMs: number; distance: number; clientScore: number; finished: boolean }): void;
}
