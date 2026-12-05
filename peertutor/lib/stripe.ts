import Stripe from "stripe";
import { env } from "@/lib/env";

let client: Stripe | null = null;

/** Client Stripe (test mode) oppure null se STRIPE_SECRET_KEY manca. */
export function getStripe(): Stripe | null {
  const key = env.stripeSecretKey;
  if (!key) return null;
  if (!client) {
    client = new Stripe(key, { maxNetworkRetries: 2, timeout: 15_000 });
  }
  return client;
}
