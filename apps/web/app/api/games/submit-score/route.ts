import { runSubmissionSchema } from "@uwanja/game-sdk";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { readJson, route } from "@/lib/server/http";
import { submitRun } from "@/lib/server/sessions";

/**
 * POST /api/games/submit-score — verify a finished run.
 * The client's score is ignored; the server rebuilds the stage from the
 * session seed, validates every event and recomputes the score.
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  await rateLimit(`submit_${user.uid}`, 30, 3600);
  const sub = await readJson(req, runSubmissionSchema);
  return Response.json(await submitRun(user.uid, sub));
});
