// Keeps the subscriptions table in sync with Stripe.
//
// Stripe can deliver events late, out of order or more than once. So every
// event only tells us *which* subscription changed; its current state is then
// fetched from Stripe and saved whole. Replaying an event, or handling an old
// one after a newer one, writes the same up-to-date row. Event ids are also
// recorded so exact duplicates are skipped without calling Stripe.

import type Stripe from "stripe";
import type { StripeApi } from "./stripe";
import { isUserId, shouldReplace, toIso, toSubscriptionRecord, type SubscriptionStore } from "./subscription";

export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
] as const;

export interface WebhookDeps {
  stripe: Pick<StripeApi, "subscriptions">;
  store: SubscriptionStore;
}

export type SyncResult =
  | { outcome: "saved"; userId: string; status: string }
  | { outcome: "kept-existing"; userId: string }
  | { outcome: "ignored"; reason: string };

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/** The app user a subscription belongs to: its metadata, then a known customer, then the checkout's user. */
async function resolveUserId(sub: Stripe.Subscription, store: SubscriptionStore, fallback: string | null): Promise<string | null> {
  const fromMetadata = sub.metadata?.user_id;
  if (isUserId(fromMetadata)) return fromMetadata;
  const customerId = idOf(sub.customer);
  if (customerId) {
    const known = await store.findUserIdByCustomer(customerId);
    if (known) return known;
  }
  return isUserId(fallback) ? fallback : null;
}

interface SyncOptions {
  /** User from a checkout session, used when the subscription has no user_id metadata. */
  fallbackUserId?: string | null;
  /** Set when the user accepted the immediate-start terms at checkout. */
  withdrawalConsentAt?: string | null;
}

/** Fetches a subscription from Stripe and saves its current state. */
export async function syncSubscription(subscriptionId: string, deps: WebhookDeps, options: SyncOptions = {}): Promise<SyncResult> {
  const sub = await deps.stripe.subscriptions.retrieve(subscriptionId);
  const userId = await resolveUserId(sub, deps.store, options.fallbackUserId ?? null);
  if (!userId) return { outcome: "ignored", reason: `subscription ${sub.id} has no Feectory user` };

  const record = toSubscriptionRecord(sub, userId);
  if (!record.stripe_customer_id) return { outcome: "ignored", reason: `subscription ${sub.id} has no customer` };
  if (options.withdrawalConsentAt) record.withdrawal_consent_at = options.withdrawalConsentAt;

  const existing = await deps.store.getByUser(userId);
  if (!shouldReplace(existing, record)) return { outcome: "kept-existing", userId };
  await deps.store.upsert(record);
  return { outcome: "saved", userId, status: record.status };
}

/** Saves the subscription a completed checkout created. Used by the webhook and the success page. */
export async function syncCheckoutSession(session: Stripe.Checkout.Session, deps: WebhookDeps, consentAt: string | null = null): Promise<SyncResult> {
  if (session.mode !== "subscription") return { outcome: "ignored", reason: "not a subscription checkout" };
  const subscriptionId = idOf(session.subscription);
  if (!subscriptionId) return { outcome: "ignored", reason: "checkout has no subscription yet" };
  const accepted = session.consent?.terms_of_service === "accepted";
  return syncSubscription(subscriptionId, deps, {
    fallbackUserId: session.client_reference_id ?? session.metadata?.user_id ?? null,
    withdrawalConsentAt: accepted ? consentAt ?? toIso(session.created) : null,
  });
}

/**
 * The subscription an invoice was for. API versions from 2025-03-31 keep it
 * under `parent`; older webhook endpoints still send the top-level field.
 */
export function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacy = (invoice as { subscription?: string | { id: string } | null }).subscription;
  return idOf(invoice.parent?.subscription_details?.subscription) ?? idOf(legacy);
}

/** Applies one verified event. Unknown event types are ignored. */
export async function handleStripeEvent(event: Stripe.Event, deps: WebhookDeps): Promise<SyncResult> {
  switch (event.type) {
    case "checkout.session.completed":
      return syncCheckoutSession(event.data.object, deps, toIso(event.created));
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return syncSubscription(event.data.object.id, deps);
    case "invoice.paid":
    case "invoice.payment_failed": {
      const subscriptionId = invoiceSubscriptionId(event.data.object);
      if (!subscriptionId) return { outcome: "ignored", reason: "invoice is not for a subscription" };
      return syncSubscription(subscriptionId, deps);
    }
    default:
      return { outcome: "ignored", reason: `unhandled event type ${event.type}` };
  }
}

export interface ProcessResult {
  duplicate: boolean;
  result?: SyncResult;
}

/** Skips events already handled, applies the rest and records them once they succeed. */
export async function processWebhookEvent(event: Stripe.Event, deps: WebhookDeps): Promise<ProcessResult> {
  if (!(HANDLED_EVENTS as readonly string[]).includes(event.type)) {
    return { duplicate: false, result: { outcome: "ignored", reason: `unhandled event type ${event.type}` } };
  }
  if (await deps.store.hasProcessedEvent(event.id)) return { duplicate: true };
  const result = await handleStripeEvent(event, deps);
  await deps.store.markEventProcessed(event.id, event.type);
  return { duplicate: false, result };
}
