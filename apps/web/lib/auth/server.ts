import "server-only";

import { adminAppCheck, adminAuth, adminDb, missingAdminEnv } from "@/lib/firebase/admin";
import { forbidden, HttpError, unauthorized } from "@/lib/server/http";

export interface AuthedUser {
  uid: string;
  email: string | null;
  name: string | null;
}

/**
 * Verifies the Firebase ID token sent as `Authorization: Bearer <token>` and,
 * when enforced, the App Check token in `X-Firebase-AppCheck`.
 * Also blocks suspended accounts. Admin SDK writes bypass security rules, so
 * every route that writes player data must call this first.
 */
export async function requireUser(req: Request, opts: { allowMissingProfile?: boolean } = {}): Promise<AuthedUser> {
  const missing = missingAdminEnv();
  if (missing.length) {
    throw new HttpError(
      503,
      "server_not_configured",
      `The server can't read ${missing.join(", ")} on this deployment. Add ${missing.length > 1 ? "them" : "it"} in Vercel (Production), then redeploy.`,
    );
  }
  await verifyAppCheck(req);

  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match?.[1]) throw unauthorized();

  let decoded;
  try {
    decoded = await adminAuth().verifyIdToken(match[1], true);
  } catch {
    throw unauthorized("Your session has expired. Sign in again.");
  }

  if (!opts.allowMissingProfile) {
    const snap = await adminDb().doc(`users/${decoded.uid}`).get();
    if (!snap.exists) throw forbidden("profile_missing", "Finish setting up your profile first.");
    if (snap.get("status") === "suspended") throw forbidden("suspended", "This account is suspended.");
  }

  return { uid: decoded.uid, email: decoded.email ?? null, name: (decoded.name as string | undefined) ?? null };
}

/** App Check is enforced only when APP_CHECK_ENFORCE=true (enable it once the site key is live). */
export async function verifyAppCheck(req: Request): Promise<void> {
  if (process.env.APP_CHECK_ENFORCE !== "true") return;
  const token = req.headers.get("x-firebase-appcheck");
  if (!token) throw forbidden("app_check_missing", "This request did not come from the Uwanja app.");
  try {
    await adminAppCheck().verifyToken(token);
  } catch {
    throw forbidden("app_check_invalid", "This request did not come from the Uwanja app.");
  }
}
