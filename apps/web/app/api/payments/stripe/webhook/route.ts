import { FieldValue } from "firebase-admin/firestore";
import type Stripe from "stripe";
import { adminDb } from "@/lib/firebase/admin";
import { stripeConfig } from "@/lib/server/payments/config";
import { completePayment, failPayment } from "@/lib/server/payments/fulfil";
import { stripe } from "@/lib/server/payments/stripe";

/**
 * POST /api/payments/stripe/webhook — the only place card payments credit gems.
 * Signature is verified against the raw body; each event id is processed once.
 */
export async function POST(req: Request) {
  const cfg = stripeConfig();
  if (!cfg.configured) return new Response("Stripe not configured", { status: 503 });

  const signature = req.headers.get("stripe-signature");
  const payload = await req.text();
  if (!signature) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(payload, signature, cfg.webhookSecret);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const db = adminDb();
  const seenRef = db.doc(`stripeEvents/${event.id}`);
  if ((await seenRef.get()).exists) return Response.json({ received: true, duplicate: true });

  const session = event.data.object as Stripe.Checkout.Session;
  const reference = session?.metadata?.reference;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      if (reference && session.payment_status === "paid") {
        const outcome = await completePayment(reference, {
          amountMinor: session.amount_total ?? -1,
          currency: session.currency ?? "",
          receipt: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
        });
        console.info("[stripe] fulfilment", reference, outcome);
      }
      break;
    case "checkout.session.async_payment_failed":
      if (reference) await failPayment(reference, "async_payment_failed");
      break;
    case "checkout.session.expired":
      if (reference) await failPayment(reference, "checkout_expired", "cancelled");
      break;
    default:
      break;
  }

  await seenRef.set({ type: event.type, processedAt: FieldValue.serverTimestamp() });
  return Response.json({ received: true });
}
