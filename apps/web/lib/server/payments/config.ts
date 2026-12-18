import "server-only";

/**
 * Payment configuration. Live payments stay OFF unless PAYMENTS_LIVE_ENABLED
 * is exactly "true", even if production credentials are present.
 */
export function livePaymentsAllowed(): boolean {
  return process.env.PAYMENTS_LIVE_ENABLED === "true";
}

export function mpesaConfig() {
  const environment = process.env.MPESA_ENVIRONMENT === "production" ? "production" : "sandbox";
  const cfg = {
    environment,
    baseUrl: environment === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    consumerKey: process.env.MPESA_CONSUMER_KEY ?? "",
    consumerSecret: process.env.MPESA_CONSUMER_SECRET ?? "",
    shortcode: process.env.MPESA_SHORTCODE ?? "",
    passkey: process.env.MPESA_PASSKEY ?? "",
    callbackUrl: process.env.MPESA_CALLBACK_URL ?? "",
    callbackSecret: process.env.MPESA_CALLBACK_SECRET ?? "",
    /** Confirm callbacks with an STK Query before crediting (default on). */
    verifyWithQuery: process.env.MPESA_VERIFY_WITH_QUERY !== "false",
  } as const;
  const configured = Boolean(cfg.consumerKey && cfg.consumerSecret && cfg.shortcode && cfg.passkey && cfg.callbackUrl && cfg.callbackSecret.length >= 24);
  const blocked = environment === "production" && !livePaymentsAllowed();
  return { ...cfg, configured, blocked };
}

export function stripeConfig() {
  const secretKey = process.env.STRIPE_SECRET_KEY ?? "";
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const live = secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_");
  return {
    secretKey,
    webhookSecret,
    live,
    configured: Boolean(secretKey && webhookSecret),
    blocked: live && !livePaymentsAllowed(),
  };
}
