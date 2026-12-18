import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, route } from "@/lib/server/http";
import { equipItem } from "@/lib/server/store";

const body = z.object({ itemId: z.string().regex(/^[a-z0-9-]{3,48}$/) });

/** POST /api/inventory/equip — equip an item the player owns. */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  await rateLimit(`equip_${user.uid}`, 60, 600);
  const { itemId } = await readJson(req, body);
  return Response.json(await equipItem(user.uid, itemId));
});
