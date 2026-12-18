import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, route } from "@/lib/server/http";
import { startSession } from "@/lib/server/sessions";

const body = z.object({ gameId: z.string().regex(/^[a-z0-9-]{2,32}$/) });

/** POST /api/games/sessions — start a server-tracked run and receive its stage seed. */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  await rateLimit(`session_${user.uid}`, 40, 3600);
  const { gameId } = await readJson(req, body);
  return Response.json(await startSession(user.uid, gameId), { status: 201 });
});
