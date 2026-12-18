"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { AuthGate } from "@/components/layout/AuthGate";
import { FirebaseNotice } from "@/components/layout/FirebaseNotice";
import type { PlayableId } from "@/games/engine/GameRegistry";

function Loading() {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-night text-ink" aria-busy="true">
      <Loader2 className="size-10 animate-spin text-volt" />
      <p className="mt-3 text-ink-muted">Loading the highway…</p>
    </div>
  );
}

// Three.js, Rapier (WASM) and the game code load only on the play route, client-side.
const GAME_MODULES: Record<PlayableId, React.ComponentType> = {
  "nganya-rush": dynamic(() => import("@/games/nganya-rush/NganyaRushGame"), { ssr: false, loading: Loading }),
  hatari: dynamic(() => import("@/games/hatari/HatariGame"), { ssr: false, loading: Loading }),
};

export function PlayClient({ gameId }: { gameId: PlayableId }) {
  const Game = GAME_MODULES[gameId];
  return (
    <>
      <FirebaseNotice />
      <AuthGate fallback={<Loading />}>
        <Game />
      </AuthGate>
    </>
  );
}
