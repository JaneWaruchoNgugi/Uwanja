import "server-only";

import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { mpesaConfig } from "./config";

/**
 * Safaricom M-Pesa Daraja (STK Push / Lipa na M-Pesa Online) helpers.
 * Pure helpers are exported separately (see mpesa-utils.ts) so they can be unit tested.
 */
export { normaliseKenyanPhone, darajaTimestamp, stkPassword, parseStkCallback, type StkCallbackResult } from "./mpesa-utils";
import { darajaTimestamp, stkPassword } from "./mpesa-utils";

let tokenCache: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  const cfg = mpesaConfig();
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const basic = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString("base64");
  const res = await fetch(`${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${basic}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Daraja OAuth failed with HTTP ${res.status}`);
  const data = z.object({ access_token: z.string(), expires_in: z.coerce.number() }).parse(await res.json());
  tokenCache = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

export async function stkPush(input: { phone: string; amountKes: number; reference: string }) {
  const cfg = mpesaConfig();
  const timestamp = darajaTimestamp();
  const callback = new URL(cfg.callbackUrl);
  callback.searchParams.set("token", cfg.callbackSecret);
  const res = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: cfg.shortcode,
      Password: stkPassword(cfg.shortcode, cfg.passkey, timestamp),
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: Math.round(input.amountKes),
      PartyA: input.phone,
      PartyB: cfg.shortcode,
      PhoneNumber: input.phone,
      CallBackURL: callback.toString(),
      AccountReference: "UWANJA",
      TransactionDesc: "Kibo Gems",
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || json.ResponseCode !== "0" || typeof json.CheckoutRequestID !== "string") {
    throw new Error(`STK push rejected: ${String(json.errorMessage ?? json.ResponseDescription ?? res.status)}`);
  }
  return { checkoutRequestId: json.CheckoutRequestID as string, customerMessage: String(json.CustomerMessage ?? "") };
}

/** Asks Daraja for the authoritative result of an STK push. */
export async function stkQuery(checkoutRequestId: string): Promise<{ resultCode: string | null }> {
  const cfg = mpesaConfig();
  const timestamp = darajaTimestamp();
  const res = await fetch(`${cfg.baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: cfg.shortcode,
      Password: stkPassword(cfg.shortcode, cfg.passkey, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { resultCode: json.ResultCode === undefined ? null : String(json.ResultCode) };
}

/** Constant-time comparison of the callback URL token. */
export function callbackTokenValid(token: string | null): boolean {
  const secret = mpesaConfig().callbackSecret;
  if (!token || !secret) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
