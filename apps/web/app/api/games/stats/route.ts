import { connection } from "next/server";
import { adminRtdb, isAdminConfigured } from "@/lib/firebase/admin";
import { GAMES } from "@/games/engine/catalog";

let cache: { at: number; data: Record<string, number> } | null = null;

/** GET /api/games/stats — live player counts per game from Realtime Database presence. */
export async function GET() {
  await connection();
  if (!isAdminConfigured()) return Response.json({ players: {} , live: false });
  if (cache && Date.now() - cache.at < 15_000) return Response.json({ players: cache.data, live: true });
  const players: Record<string, number> = {};
  try {
    await Promise.all(
      GAMES.filter((g) => g.status === "available").map(async (g) => {
        const snap = await adminRtdb().ref(`presence/${g.id}`).get();
        let n = 0;
        snap.forEach((room) => {
          n += room.numChildren();
        });
        players[g.id] = n;
      }),
    );
    cache = { at: Date.now(), data: players };
    return Response.json({ players, live: true });
  } catch (e) {
    console.warn("[stats] presence read failed", e);
    return Response.json({ players: {}, live: false });
  }
}
