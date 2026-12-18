import { z } from "zod";

/** Accepts 07XXXXXXXX, 01XXXXXXXX, +2547…, 2547… and returns 2547XXXXXXXX / 2541XXXXXXXX, or null. */
export function normaliseKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "").replace(/^\+/, "");
  let local: string;
  if (/^0[17]\d{8}$/.test(digits)) local = digits.slice(1);
  else if (/^254[17]\d{8}$/.test(digits)) local = digits.slice(3);
  else if (/^[17]\d{8}$/.test(digits)) local = digits;
  else return null;
  return `254${local}`;
}

/** Daraja timestamp: YYYYMMDDHHmmss in East Africa Time (UTC+3). */
export function darajaTimestamp(now = new Date()): string {
  const eat = new Date(now.getTime() + 3 * 3600_000);
  return eat.toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

export function stkPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}

const callbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string(),
      CheckoutRequestID: z.string(),
      ResultCode: z.coerce.number(),
      ResultDesc: z.string(),
      CallbackMetadata: z
        .object({
          Item: z.array(z.object({ Name: z.string(), Value: z.union([z.string(), z.number()]).optional() })),
        })
        .optional(),
    }),
  }),
});

export type StkCallbackResult =
  | { ok: true; checkoutRequestId: string; amount: number; receipt: string; phone: string | null }
  | { ok: false; checkoutRequestId: string; resultCode: number; reason: string };

/** Parses the STK callback body. Returns null for malformed payloads. */
export function parseStkCallback(body: unknown): StkCallbackResult | null {
  const parsed = callbackSchema.safeParse(body);
  if (!parsed.success) return null;
  const cb = parsed.data.Body.stkCallback;
  if (cb.ResultCode !== 0) {
    return { ok: false, checkoutRequestId: cb.CheckoutRequestID, resultCode: cb.ResultCode, reason: cb.ResultDesc };
  }
  const items = new Map((cb.CallbackMetadata?.Item ?? []).map((i) => [i.Name, i.Value]));
  const amount = Number(items.get("Amount"));
  const receipt = String(items.get("MpesaReceiptNumber") ?? "");
  if (!Number.isFinite(amount) || !receipt) return null;
  const phone = items.get("PhoneNumber");
  return { ok: true, checkoutRequestId: cb.CheckoutRequestID, amount, receipt, phone: phone === undefined ? null : String(phone) };
}
