import { requireUser } from "@/lib/auth/server";
import { adminDb } from "@/lib/firebase/admin";
import { route } from "@/lib/server/http";

/** GET /api/wallet/balance — the signed-in player's balances (server read). */
export const GET = route(async (req: Request) => {
  const user = await requireUser(req);
  const snap = await adminDb().doc(`wallets/${user.uid}`).get();
  return Response.json({
    shillings: Number(snap.get("shillings") ?? 0),
    kiboGems: Number(snap.get("kiboGems") ?? 0),
    updatedAt: snap.updateTime?.toMillis() ?? null,
  });
});
