import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, route } from "@/lib/server/http";
import { bootstrapProfile, USERNAME_RE } from "@/lib/server/profile";

const body = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_RE, "Use 3–20 lowercase letters, numbers or underscores.")
    .optional(),
  displayName: z.string().trim().min(2).max(32).optional(),
});

/** POST /api/profile/bootstrap — create the signed-in player's profile, wallet and starter inventory (idempotent). */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req, { allowMissingProfile: true });
  await rateLimit(`bootstrap_${user.uid}`, 10, 3600);
  const input = await readJson(req, body);
  const result = await bootstrapProfile({
    uid: user.uid,
    email: user.email,
    displayName: input.displayName ?? user.name,
    requestedUsername: input.username,
  });
  return Response.json(result, { status: result.created ? 201 : 200 });
});
