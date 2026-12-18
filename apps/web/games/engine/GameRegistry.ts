import type { GameManifest } from "@uwanja/game-sdk";
import { GAMES } from "./catalog";

/**
 * Which games can actually be launched. A game is playable only when its
 * manifest says "available" AND it has a module registered in PlayClient.
 * Coming Soon games are listed in the catalogue but never routed to /play.
 */
export const PLAYABLE_IDS = ["nganya-rush", "hatari"] as const;
export type PlayableId = (typeof PLAYABLE_IDS)[number];

export function playableGames(): GameManifest[] {
  return GAMES.filter((g) => g.status === "available" && (PLAYABLE_IDS as readonly string[]).includes(g.id));
}

export function isPlayable(id: string): id is PlayableId {
  return playableGames().some((g) => g.id === id);
}
