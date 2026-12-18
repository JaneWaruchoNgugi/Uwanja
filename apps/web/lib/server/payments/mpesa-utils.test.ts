import { describe, expect, it } from "vitest";
import { darajaTimestamp, normaliseKenyanPhone, parseStkCallback, stkPassword } from "./mpesa-utils";

describe("M-Pesa helpers", () => {
  it("normalises Kenyan mobile numbers and rejects others", () => {
    expect(normaliseKenyanPhone("0712 345 678")).toBe("254712345678");
    expect(normaliseKenyanPhone("+254 112 345 678")).toBe("254112345678");
    expect(normaliseKenyanPhone("254712345678")).toBe("254712345678");
    expect(normaliseKenyanPhone("712345678")).toBe("254712345678");
    expect(normaliseKenyanPhone("0812345678")).toBeNull();
    expect(normaliseKenyanPhone("+1 415 555 0100")).toBeNull();
  });

  it("formats the Daraja timestamp in East Africa Time", () => {
    expect(darajaTimestamp(new Date("2026-12-18T21:30:05Z"))).toBe("20261219003005");
  });

  it("builds the STK password as base64(shortcode + passkey + timestamp)", () => {
    expect(stkPassword("174379", "key", "20261218120000")).toBe(Buffer.from("174379key20261218120000").toString("base64"));
  });

  it("parses a successful callback", () => {
    const r = parseStkCallback({
      Body: {
        stkCallback: {
          MerchantRequestID: "m1",
          CheckoutRequestID: "ws_CO_1",
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: { Item: [{ Name: "Amount", Value: 100 }, { Name: "MpesaReceiptNumber", Value: "QKX1" }, { Name: "PhoneNumber", Value: 254712345678 }] },
        },
      },
    });
    expect(r).toEqual({ ok: true, checkoutRequestId: "ws_CO_1", amount: 100, receipt: "QKX1", phone: "254712345678" });
  });

  it("reports cancelled payments and rejects malformed bodies", () => {
    expect(parseStkCallback({ Body: { stkCallback: { MerchantRequestID: "m", CheckoutRequestID: "ws_CO_2", ResultCode: 1032, ResultDesc: "Request cancelled by user" } } })).toEqual({
      ok: false,
      checkoutRequestId: "ws_CO_2",
      resultCode: 1032,
      reason: "Request cancelled by user",
    });
    expect(parseStkCallback({ Body: {} })).toBeNull();
    expect(parseStkCallback({ Body: { stkCallback: { MerchantRequestID: "m", CheckoutRequestID: "x", ResultCode: 0, ResultDesc: "ok", CallbackMetadata: { Item: [] } } } })).toBeNull();
  });
});
