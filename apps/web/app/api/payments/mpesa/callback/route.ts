import { adminDb } from "@/lib/firebase/admin";
import { mpesaConfig } from "@/lib/server/payments/config";
import { completePayment, failPayment } from "@/lib/server/payments/fulfil";
import { callbackTokenValid, parseStkCallback, stkQuery } from "@/lib/server/payments/mpesa";

const ACCEPTED = { ResultCode: 0, ResultDesc: "Accepted" };

/**
 * POST /api/payments/mpesa/callback?token=… — Daraja STK result callback.
 *
 * Verification layers: (1) secret token in the registered callback URL,
 * (2) the CheckoutRequestID must match a payment we initiated,
 * (3) optional STK Query confirming the result with Safaricom,
 * (4) amount must equal the pack price. Crediting is idempotent.
 */
export async function POST(req: Request) {
  if (!callbackTokenValid(new URL(req.url).searchParams.get("token"))) {
    return Response.json({ ResultCode: 1, ResultDesc: "Rejected" }, { status: 401 });
  }
  const parsed = parseStkCallback(await req.json().catch(() => null));
  if (!parsed) return Response.json({ ResultCode: 1, ResultDesc: "Malformed" }, { status: 400 });

  const match = await adminDb()
    .collection("paymentTransactions")
    .where("providerReference", "==", parsed.checkoutRequestId)
    .limit(1)
    .get();
  const doc = match.docs[0];
  if (!doc || doc.get("provider") !== "mpesa") {
    console.warn("[mpesa] callback for unknown checkout", parsed.checkoutRequestId);
    return Response.json(ACCEPTED);
  }

  if (!parsed.ok) {
    await failPayment(doc.id, `mpesa_${parsed.resultCode}: ${parsed.reason}`, parsed.resultCode === 1032 ? "cancelled" : "failed");
    return Response.json(ACCEPTED);
  }

  if (mpesaConfig().verifyWithQuery) {
    try {
      const q = await stkQuery(parsed.checkoutRequestId);
      if (q.resultCode !== "0") {
        console.warn("[mpesa] STK query did not confirm payment", doc.id, q.resultCode);
        return Response.json(ACCEPTED);
      }
    } catch (e) {
      console.error("[mpesa] STK query failed; leaving payment pending", e);
      return Response.json({ ResultCode: 1, ResultDesc: "Retry" }, { status: 503 });
    }
  }

  const outcome = await completePayment(doc.id, { amountMinor: Math.round(parsed.amount), currency: "KES", receipt: parsed.receipt });
  console.info("[mpesa] callback processed", doc.id, outcome);
  return Response.json(ACCEPTED);
}
