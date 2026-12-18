import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, route } from "@/lib/server/http";
import { purchaseItem } from "@/lib/server/store";

const body = z.object({
  itemId: z.string().regex(/^[a-z0-9-]{3,48}$/),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});

/** POST /api/store/purchase — buy a catalogue item with Shillings or Kibo Gems. */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  await rateLimit(`purchase_${user.uid}`, 30, 600);
  const { itemId, idempotencyKey } = await readJson(req, body);
  return Response.json(await purchaseItem(user.uid, itemId, idempotencyKey));
});
