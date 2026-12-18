import "server-only";

import Stripe from "stripe";
import { stripeConfig } from "./config";

let client: Stripe | null = null;

/** Stripe client pinned to the SDK's bundled API version. */
export function stripe(): Stripe {
  if (!client) client = new Stripe(stripeConfig().secretKey);
  return client;
}
