import { z } from "zod";
import { requireUser } from "@/lib/auth/server";
import { rateLimit } from "@/lib/security/rate-limit";
import { HttpError, readJson, route } from "@/lib/server/http";
import { stripeConfig } from "@/lib/server/payments/config";
import { attachProviderReference, createPendingPayment, failPayment, requirePack } from "@/lib/server/payments/fulfil";
import { stripe } from "@/lib/server/payments/stripe";
import { totalGems } from "@uwanja/economy";

const body = z.object({
  packId: z.string().regex(/^[a-z0-9-]{3,32}$/),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
});

/** POST /api/payments/stripe/checkout — create a Stripe Checkout Session for a gem pack. */
export const POST = route(async (req: Request) => {
  const user = await requireUser(req);
  const cfg = stripeConfig();
  if (!cfg.configured) throw new HttpError(503, "stripe_not_configured", "Card payments are not set up on this server yet.");
  if (cfg.blocked) throw new HttpError(503, "live_payments_disabled", "Live card payments are not enabled.");
  await rateLimit(`stripe_${user.uid}`, 10, 600);

  const input = await readJson(req, body);
  const pack = requirePack(input.packId);
  const pending = await createPendingPayment({
    uid: user.uid,
    provider: "stripe",
    pack,
    idempotencyKey: input.idempotencyKey,
    amountMinor: pack.priceUsdCents,
    currency: "USD",
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? new URL(req.url).origin;
  try {
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        client_reference_id: pending.reference,
        metadata: { reference: pending.reference, uid: user.uid, packId: pack.packId },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: pack.priceUsdCents,
              product_data: { name: `${pack.name}: ${totalGems(pack)} Kibo Gems` },
            },
          },
        ],
        success_url: `${appUrl}/wallet?payment=${pending.reference}`,
        cancel_url: `${appUrl}/wallet?payment=cancelled`,
      },
      { idempotencyKey: pending.reference },
    );
    if (pending.created) await attachProviderReference(pending.reference, session.id, "pending");
    return Response.json({ reference: pending.reference, url: session.url });
  } catch (e) {
    console.error("[stripe] checkout create failed", e);
    if (pending.created) await failPayment(pending.reference, "checkout_create_failed");
    throw new HttpError(502, "stripe_unavailable", "Card checkout is unavailable right now. Try again shortly.");
  }
});
