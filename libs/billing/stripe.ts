// The Stripe client, set up for Cloudflare Workers (OpenNext) as well as
// Node: requests go through fetch and webhook signatures are checked with
// Web Crypto (SubtleCrypto), which only has an async API.

import Stripe from "stripe";

/** The parts of the Stripe API billing uses, so tests can pass a fake. */
export interface StripeApi {
  customers: { create(params: Stripe.CustomerCreateParams, options?: { idempotencyKey?: string }): Promise<{ id: string }> };
  subscriptions: {
    retrieve(id: string): Promise<Stripe.Subscription>;
    list(params: Stripe.SubscriptionListParams): Promise<{ data: Pick<Stripe.Subscription, "id" | "status">[] }>;
  };
  checkout: {
    sessions: {
      create(params: Stripe.Checkout.SessionCreateParams): Promise<{ id: string; url: string | null }>;
      retrieve(id: string): Promise<Stripe.Checkout.Session>;
      list(params: Stripe.Checkout.SessionListParams): Promise<{ data: Pick<Stripe.Checkout.Session, "id" | "status">[] }>;
      expire(id: string): Promise<unknown>;
    };
  };
  billingPortal: { sessions: { create(params: Stripe.BillingPortal.SessionCreateParams): Promise<{ url: string }> } };
  prices: { retrieve(id: string): Promise<Stripe.Price> };
}

export function createStripeClient(secretKey: string): Stripe {
  return new Stripe(secretKey, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    appInfo: { name: "Feectory" },
  });
}

const cryptoProvider = Stripe.createSubtleCryptoProvider();

export class WebhookSignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookSignatureError";
  }
}

/**
 * Checks the `stripe-signature` header against the raw request body and
 * returns the event. Throws WebhookSignatureError when the signature is
 * missing, wrong or too old (Stripe's default 5-minute tolerance).
 */
export async function verifyWebhookEvent(rawBody: string, signature: string | null, secret: string): Promise<Stripe.Event> {
  if (!signature) throw new WebhookSignatureError("Missing stripe-signature header");
  try {
    return await Stripe.webhooks.constructEventAsync(rawBody, signature, secret, undefined, cryptoProvider);
  } catch (error) {
    throw new WebhookSignatureError(error instanceof Error ? error.message : "Invalid signature");
  }
}
