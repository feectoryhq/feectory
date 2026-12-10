// Request handlers behind /api/billing/*. The route files only wire in the
// real Supabase and Stripe clients; everything else lives here so it can be
// tested with plain Request objects and fakes.

import type Stripe from "stripe";
import { isEntitledStatus } from "./access";
import { BillingConfigError, parseInterval, type BillingConfig, type BillingInterval, type BillingSettings } from "./config";
import { verifyWebhookEvent, WebhookSignatureError, type StripeApi } from "./stripe";
import type { SubscriptionRecord, SubscriptionStore } from "./subscription";
import { processWebhookEvent } from "./webhook";

export interface BillingUser {
  id: string;
  email?: string | null;
}

export interface BillingDeps {
  /** Reads the billing settings; may throw BillingConfigError. */
  loadSettings(): BillingSettings;
  stripe(config: BillingConfig): StripeApi;
}

export interface UserBillingDeps extends BillingDeps {
  getUser(): Promise<BillingUser | null>;
  loadSubscription(userId: string): Promise<SubscriptionRecord | null>;
}

export interface WebhookRouteDeps extends BillingDeps {
  store(config: BillingConfig): SubscriptionStore;
}

const NO_STORE = { "cache-control": "no-store" };

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

const error = (status: number, message: string) => json({ error: message }, status);

/** Where Stripe sends people back to: SITE_URL when set, else this request's origin. */
export function appOrigin(config: BillingConfig, req: Request): string {
  return config.siteUrl ?? new URL(req.url).origin;
}

/**
 * Billing actions are POSTs from our own pages. Browsers send Origin on every
 * cross-site POST, so requiring it to match stops other sites from starting a
 * checkout or opening the portal with the user's cookies.
 */
export function isSameOrigin(req: Request, config: BillingConfig): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  return origin === new URL(req.url).origin || (config.siteUrl !== null && origin === config.siteUrl);
}

function settingsOrResponse(deps: BillingDeps): BillingConfig | Response {
  let settings: BillingSettings;
  try {
    settings = deps.loadSettings();
  } catch (e) {
    console.error(e instanceof BillingConfigError ? e.message : e);
    return error(503, "Billing is not available right now.");
  }
  if (!settings.enabled) return error(404, "Billing is not enabled on this deployment.");
  return settings;
}

async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

type Prepared = { config: BillingConfig; user: BillingUser; body: Record<string, unknown> };

async function prepareUserRequest(req: Request, deps: UserBillingDeps): Promise<Prepared | Response> {
  const config = settingsOrResponse(deps);
  if (config instanceof Response) return config;
  if (!isSameOrigin(req, config)) return error(403, "Cross-site requests are not allowed.");
  const user = await deps.getUser();
  if (!user) return error(401, "Sign in to manage billing.");
  const body = await readJson(req);
  if (!body) return error(400, "Send a JSON object.");
  return { config, user, body };
}

export interface CheckoutInput {
  user: BillingUser;
  interval: BillingInterval;
  existing: SubscriptionRecord | null;
  origin: string;
}

/** The Stripe Checkout session for a new subscription. */
export function buildCheckoutParams(config: BillingConfig, { user, interval, existing, origin }: CheckoutInput): Stripe.Checkout.SessionCreateParams {
  const price = config.prices[interval];
  if (!price) throw new Error(`No price configured for ${interval}`);
  // One free trial per person: only on their first subscription.
  const trialDays = existing ? 0 : config.trialDays;
  const collectsTax = config.automaticTax || config.taxIdCollection;

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    subscription_data: {
      metadata: { user_id: user.id },
      ...(trialDays > 0 ? { trial_period_days: trialDays } : {}),
    },
    success_url: `${origin}/dashboard/settings?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/dashboard/settings?checkout=canceled`,
    allow_promotion_codes: config.allowPromotionCodes || undefined,
    automatic_tax: { enabled: config.automaticTax },
    tax_id_collection: config.taxIdCollection ? { enabled: true } : undefined,
    // VAT depends on where the customer is, so ask for their address.
    billing_address_collection: config.automaticTax ? "required" : "auto",
  };

  // Reuse the Stripe customer from an earlier subscription, so invoices and
  // payment methods stay in one place.
  if (existing?.stripe_customer_id) {
    params.customer = existing.stripe_customer_id;
    if (collectsTax) params.customer_update = { address: "auto", name: "auto" };
  } else if (user.email) {
    params.customer_email = user.email;
  }

  if (config.withdrawalConsent) {
    params.consent_collection = { terms_of_service: "required" };
    params.custom_text = { terms_of_service_acceptance: { message: config.withdrawalConsentText } };
  }
  return params;
}

/** POST /api/billing/checkout with `{ "interval": "monthly" | "yearly" }`. Returns `{ url }`. */
export async function handleCheckoutRequest(req: Request, deps: UserBillingDeps): Promise<Response> {
  const prepared = await prepareUserRequest(req, deps);
  if (prepared instanceof Response) return prepared;
  const { config, user, body } = prepared;

  const interval = parseInterval(config, body.interval);
  if (!interval) return error(400, "Choose a billing period that is available.");

  const existing = await deps.loadSubscription(user.id);
  if (existing && isEntitledStatus(existing.status)) {
    return error(409, "You already have a subscription. Manage it from the billing portal.");
  }

  try {
    const session = await deps.stripe(config).checkout.sessions.create(buildCheckoutParams(config, { user, interval, existing, origin: appOrigin(config, req) }));
    if (!session.url) throw new Error(`Checkout session ${session.id} has no URL`);
    return json({ url: session.url });
  } catch (e) {
    console.error("Could not create a checkout session:", e instanceof Error ? e.message : e);
    return error(502, "Could not open checkout. Please try again.");
  }
}

/** Portal flows a page may ask for. Anything else opens the portal home. */
const PORTAL_FLOWS = ["payment_method_update"] as const;

/** POST /api/billing/portal, optionally with `{ "flow": "payment_method_update" }`. Returns `{ url }`. */
export async function handlePortalRequest(req: Request, deps: UserBillingDeps): Promise<Response> {
  const prepared = await prepareUserRequest(req, deps);
  if (prepared instanceof Response) return prepared;
  const { config, user, body } = prepared;

  const existing = await deps.loadSubscription(user.id);
  if (!existing?.stripe_customer_id) return error(409, "There is no billing account for you yet. Subscribe first.");

  const flow = (PORTAL_FLOWS as readonly unknown[]).includes(body.flow) ? (body.flow as (typeof PORTAL_FLOWS)[number]) : null;
  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: existing.stripe_customer_id,
    return_url: `${appOrigin(config, req)}/dashboard/settings`,
  };
  if (config.portalConfigurationId) params.configuration = config.portalConfigurationId;
  if (flow) params.flow_data = { type: flow };

  try {
    const session = await deps.stripe(config).billingPortal.sessions.create(params);
    return json({ url: session.url });
  } catch (e) {
    console.error("Could not create a portal session:", e instanceof Error ? e.message : e);
    return error(502, "Could not open the billing portal. Please try again.");
  }
}

/** POST /api/billing/webhook from Stripe. */
export async function handleWebhookRequest(req: Request, deps: WebhookRouteDeps): Promise<Response> {
  const config = settingsOrResponse(deps);
  if (config instanceof Response) return config;

  // The signature covers the exact bytes Stripe sent, so read the raw text.
  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = await verifyWebhookEvent(rawBody, req.headers.get("stripe-signature"), config.webhookSecret);
  } catch (e) {
    const message = e instanceof WebhookSignatureError ? e.message : "Invalid payload";
    console.warn("Rejected a Stripe webhook:", message);
    return error(400, "Invalid signature.");
  }

  try {
    const { duplicate, result } = await processWebhookEvent(event, { stripe: deps.stripe(config), store: deps.store(config) });
    if (result?.outcome === "ignored") console.info(`Stripe event ${event.id} (${event.type}) ignored: ${result.reason}`);
    return json({ received: true, duplicate });
  } catch (e) {
    // A 500 makes Stripe retry the event later.
    console.error(`Could not handle Stripe event ${event.id} (${event.type}):`, e instanceof Error ? e.message : e);
    return error(500, "Could not process the event.");
  }
}
