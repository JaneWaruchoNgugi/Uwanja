import { requireUser } from "@/lib/auth/server";
import { adminDb } from "@/lib/firebase/admin";
import { route } from "@/lib/server/http";

/** GET /api/wallet/transactions?limit=25 — the player's most recent ledger entries. */
export const GET = route(async (req: Request) => {
  const user = await requireUser(req);
  const limit = Math.min(100, Math.max(1, Number(new URL(req.url).searchParams.get("limit") ?? 25) || 25));
  const snap = await adminDb()
    .collection("transactions")
    .where("uid", "==", user.uid)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();
  return Response.json({
    transactions: snap.docs.map((d) => ({ ...d.data(), createdAt: d.get("createdAt")?.toMillis?.() ?? null })),
  });
});
