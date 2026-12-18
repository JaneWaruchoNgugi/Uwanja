import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { HttpError, readJson, route } from "@/lib/server/http";
import { mpesaConfig } from "@/lib/server/payments/config";
import { attachProviderReference, createPendingPayment, failPayment, requirePack } from "@/lib/server/payments/fulfil";
import { normaliseKenyanPhone, stkPush } from "@/lib/server/payments/mpesa";

const body = z.object({
  packId: z.string().regex(/^[a-z0-9-]{3,32}$/),
  phone: z.string().min(9).max(16),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});

/**
 * POST /api/payments/mpesa/initiate — send an STK Push prompt to the player's phone.
 * Gems are credited only by the verified callback, never by this request.
 */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  const cfg = mpesaConfig();
  if (!cfg.configured) throw new HttpError(503, "mpesa_not_configured", "M-Pesa payments are not set up on this server yet.");
  if (cfg.blocked) throw new HttpError(503, "live_payments_disabled", "Live M-Pesa payments are not enabled.");
  await rateLimit(`mpesa_${user.uid}`, 5, 600);

  const input = await readJson(req, body);
  const pack = requirePack(input.packId);
  const phone = normaliseKenyanPhone(input.phone);
  if (!phone) throw new HttpError(400, "invalid_phone", "Enter a Safaricom number like 0712 345 678.");

  const pending = await createPendingPayment({
    uid: user.uid,
    provider: "mpesa",
    pack,
    idempotencyKey: input.idempotencyKey,
    amountMinor: pack.priceKes,
    currency: "KES",
    extra: { phoneLast3: phone.slice(-3) },
  });
  if (!pending.created) {
    return Response.json({ reference: pending.reference, status: pending.status });
  }

  try {
    const { checkoutRequestId, customerMessage } = await stkPush({ phone, amountKes: pack.priceKes, reference: pending.reference });
    await attachProviderReference(pending.reference, checkoutRequestId);
    return Response.json({ reference: pending.reference, status: "processing", message: customerMessage }, { status: 201 });
  } catch (e) {
    console.error("[mpesa] stk push failed", e);
    await failPayment(pending.reference, "stk_push_failed");
    throw new HttpError(502, "mpesa_unavailable", "M-Pesa didn't accept the request. Check the number and try again.");
  }
});
