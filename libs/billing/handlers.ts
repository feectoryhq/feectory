// Request handlers behind /api/billing/*. The route files only wire in the
// real Supabase and Stripe clients; everything else lives here so it can be
// tested with plain Request objects and fakes.

import type Stripe from "stripe";
import { hasPilotAccess } from "@/libs/pilot-access";
import { routes } from "@/libs/dashboard/routes";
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

export interface StoreDeps {
  /** Service-role storage for customers and subscriptions. */
  store(config: BillingConfig): SubscriptionStore;
}

export interface UserBillingDeps extends BillingDeps, StoreDeps {
  getUser(): Promise<BillingUser | null>;
  /** The user's own subscription row, read with their session. */
  loadSubscription(userId: string): Promise<SubscriptionRecord | null>;
}

export interface WebhookRouteDeps extends BillingDeps, StoreDeps {}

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
  /** The user's Stripe customer, created before the first checkout. */
  customerId: string;
  /** False once the customer has had any subscription: one free trial per person. */
  trialEligible: boolean;
  origin: string;
}

/** The Stripe Checkout session for a new subscription. */
export function buildCheckoutParams(config: BillingConfig, { user, interval, customerId, trialEligible, origin }: CheckoutInput): Stripe.Checkout.SessionCreateParams {
  const price = config.prices[interval];
  if (!price) throw new Error(`No price configured for ${interval}`);
  const trialDays = trialEligible ? config.trialDays : 0;
  const collectsTax = config.automaticTax || config.taxIdCollection;

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    customer: customerId,
    line_items: [{ price, quantity: 1 }],
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    subscription_data: {
      metadata: { user_id: user.id },
      ...(trialDays > 0 ? { trial_period_days: trialDays } : {}),
    },
    success_url: `${origin}${routes.billing}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${routes.billing}?checkout=canceled`,
    allow_promotion_codes: config.allowPromotionCodes || undefined,
    automatic_tax: { enabled: config.automaticTax },
    tax_id_collection: config.taxIdCollection ? { enabled: true } : undefined,
    // VAT depends on where the customer is, so ask for their address.
    billing_address_collection: config.automaticTax ? "required" : "auto",
    // Save the address and business name entered at checkout on the customer.
    customer_update: collectsTax ? { address: "auto", name: "auto" } : undefined,
  };

  if (config.withdrawalConsent) {
    params.consent_collection = { terms_of_service: "required" };
    params.custom_text = { terms_of_service_acceptance: { message: config.withdrawalConsentText } };
  }
  return params;
}

/**
 * The user's Stripe customer: from their subscription, else the one saved
 * earlier, else a new one. The idempotency key makes concurrent requests get
 * the same customer from Stripe, and the database keeps the first one saved.
 */
async function ensureCustomer(stripe: StripeApi, store: SubscriptionStore, user: BillingUser, existing: SubscriptionRecord | null): Promise<string> {
  const known = existing?.stripe_customer_id || (await store.getCustomerId(user.id));
  if (known) return known;
  const customer = await stripe.customers.create(
    { email: user.email ?? undefined, metadata: { user_id: user.id } },
    { idempotencyKey: `feectory-customer-${user.id}` },
  );
  return store.claimCustomerId(user.id, customer.id);
}

const ALREADY_SUBSCRIBED = "You already have a subscription. Manage it from the billing portal.";

/** POST /api/billing/checkout with `{ "interval": "monthly" | "yearly" }`. Returns `{ url }`. */
export async function handleCheckoutRequest(req: Request, deps: UserBillingDeps): Promise<Response> {
  const prepared = await prepareUserRequest(req, deps);
  if (prepared instanceof Response) return prepared;
  const { config, user, body } = prepared;

  if (hasPilotAccess(user)) return error(409, "Your account has pilot access, so there's nothing to pay.");

  const interval = parseInterval(config, body.interval);
  if (!interval) return error(400, "Choose a billing period that is available.");

  const existing = await deps.loadSubscription(user.id);
  if (existing && isEntitledStatus(existing.status)) return error(409, ALREADY_SUBSCRIBED);

  try {
    const stripe = deps.stripe(config);
    const customerId = await ensureCustomer(stripe, deps.store(config), user, existing);

    // Our table only learns about a subscription from the webhook, which may
    // not have arrived yet, so ask Stripe directly.
    const subscriptions = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
    if (subscriptions.data.some((sub) => isEntitledStatus(sub.status))) return error(409, ALREADY_SUBSCRIBED);

    // A checkout left open in another tab could still be paid. Close it so
    // only this one can create a subscription.
    const open = await stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 });
    await Promise.all(open.data.map((session) => stripe.checkout.sessions.expire(session.id)));

    const trialEligible = !existing && subscriptions.data.length === 0;
    const session = await stripe.checkout.sessions.create(buildCheckoutParams(config, { user, interval, customerId, trialEligible, origin: appOrigin(config, req) }));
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
  let customerId: string | null;
  try {
    customerId = existing?.stripe_customer_id || (await deps.store(config).getCustomerId(user.id));
  } catch (e) {
    console.error("Could not read the billing customer:", e instanceof Error ? e.message : e);
    return error(502, "Could not open the billing portal. Please try again.");
  }
  if (!customerId) return error(409, "There is no billing account for you yet. Subscribe first.");

  const flow = (PORTAL_FLOWS as readonly unknown[]).includes(body.flow) ? (body.flow as (typeof PORTAL_FLOWS)[number]) : null;
  const params: Stripe.BillingPortal.SessionCreateParams = {
    customer: customerId,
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
