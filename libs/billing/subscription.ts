// The `subscriptions` table: one row per user, kept in sync with Stripe by the
// webhook. Users can read their own row (RLS); only the service role writes.

import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { isEntitledStatus } from "./access";
import type { BillingConfig, BillingInterval } from "./config";

/**
 * A row of public.subscriptions. Dates are ISO strings. `status` is stored as
 * Stripe sends it, so a status Stripe adds later is saved (and, being unknown,
 * gives no access) instead of failing the webhook forever.
 */
export interface SubscriptionRecord {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  status: string;
  price_id: string | null;
  plan_interval: "month" | "year" | null;
  trial_start: string | null;
  trial_end: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancel_at: string | null;
  canceled_at: string | null;
  ended_at: string | null;
  livemode: boolean;
  /** When the user accepted the immediate-start / withdrawal terms at checkout. */
  withdrawal_consent_at?: string | null;
}

/** The columns the app reads back. */
export const SUBSCRIPTION_COLUMNS =
  "user_id, stripe_customer_id, stripe_subscription_id, status, price_id, plan_interval, trial_start, trial_end, current_period_start, current_period_end, cancel_at_period_end, cancel_at, canceled_at, ended_at, livemode";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUserId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function toIso(seconds: number | null | undefined): string | null {
  return typeof seconds === "number" && Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null;
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/** Turns a Stripe subscription into the row stored for `userId`. */
export function toSubscriptionRecord(sub: Stripe.Subscription, userId: string): SubscriptionRecord {
  const item = sub.items?.data?.[0];
  const interval: string | undefined = item?.price?.recurring?.interval;
  return {
    user_id: userId,
    stripe_customer_id: idOf(sub.customer) ?? "",
    stripe_subscription_id: sub.id,
    status: sub.status,
    price_id: item?.price?.id ?? null,
    plan_interval: interval === "month" || interval === "year" ? interval : null,
    trial_start: toIso(sub.trial_start),
    trial_end: toIso(sub.trial_end),
    current_period_start: toIso(item?.current_period_start),
    current_period_end: toIso(item?.current_period_end),
    cancel_at_period_end: !!sub.cancel_at_period_end,
    cancel_at: toIso(sub.cancel_at),
    canceled_at: toIso(sub.canceled_at),
    ended_at: toIso(sub.ended_at),
    livemode: !!sub.livemode,
  };
}

/**
 * Whether `incoming` should overwrite the stored row. Updates to the same
 * subscription always win (they are fetched fresh from Stripe). A different
 * subscription replaces the stored one unless that would swap a working plan
 * for a dead one, e.g. a late "canceled" event for an old subscription
 * arriving after the user subscribed again.
 */
export function shouldReplace(existing: Pick<SubscriptionRecord, "stripe_subscription_id" | "status"> | null, incoming: SubscriptionRecord): boolean {
  if (!existing) return true;
  if (existing.stripe_subscription_id === incoming.stripe_subscription_id) return true;
  return isEntitledStatus(incoming.status) || !isEntitledStatus(existing.status);
}

/** Which configured interval a price belongs to, if any. */
export function intervalForPrice(config: BillingConfig, priceId: string | null): BillingInterval | null {
  if (!priceId) return null;
  if (config.prices.monthly === priceId) return "monthly";
  if (config.prices.yearly === priceId) return "yearly";
  return null;
}

/** Storage used by the webhook. A fake in tests, Supabase (service role) in the app. */
export interface SubscriptionStore {
  getByUser(userId: string): Promise<SubscriptionRecord | null>;
  /** The Stripe customer saved for a user before their first checkout, if any. */
  getCustomerId(userId: string): Promise<string | null>;
  /**
   * Saves `customerId` as the user's Stripe customer unless one is already
   * saved, and returns whichever is stored, so concurrent checkouts share one.
   */
  claimCustomerId(userId: string, customerId: string): Promise<string>;
  findUserIdByCustomer(customerId: string): Promise<string | null>;
  upsert(record: SubscriptionRecord): Promise<void>;
  hasProcessedEvent(eventId: string): Promise<boolean>;
  markEventProcessed(eventId: string, type: string): Promise<void>;
}

function fail(action: string, error: { message?: string; code?: string }): never {
  throw new Error(`Could not ${action}: ${error.code ?? ""} ${error.message ?? ""}`.trim());
}

/** The store backed by Supabase. Pass a service-role client: these tables have no write policies. */
export function createSupabaseSubscriptionStore(supabase: SupabaseClient): SubscriptionStore {
  async function getCustomerId(userId: string): Promise<string | null> {
    const { data, error } = await supabase.from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
    if (error) fail("read the billing customer", error);
    return (data as { stripe_customer_id: string } | null)?.stripe_customer_id ?? null;
  }

  return {
    async getByUser(userId) {
      const { data, error } = await supabase.from("subscriptions").select(SUBSCRIPTION_COLUMNS).eq("user_id", userId).maybeSingle();
      if (error) fail("read the subscription", error);
      return (data as SubscriptionRecord | null) ?? null;
    },
    getCustomerId,
    async claimCustomerId(userId, customerId) {
      const { error } = await supabase
        .from("billing_customers")
        .upsert({ user_id: userId, stripe_customer_id: customerId }, { onConflict: "user_id", ignoreDuplicates: true });
      if (error) fail("save the billing customer", error);
      const stored = await getCustomerId(userId);
      if (!stored) throw new Error("Could not save the billing customer");
      return stored;
    },
    async findUserIdByCustomer(customerId) {
      for (const table of ["billing_customers", "subscriptions"]) {
        const { data, error } = await supabase.from(table).select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
        if (error) fail("look up the customer", error);
        const userId = (data as { user_id: string } | null)?.user_id;
        if (userId) return userId;
      }
      return null;
    },
    async upsert(record) {
      const { error } = await supabase.from("subscriptions").upsert(record, { onConflict: "user_id" });
      if (error) fail("save the subscription", error);
    },
    async hasProcessedEvent(eventId) {
      const { data, error } = await supabase.from("stripe_webhook_events").select("id").eq("id", eventId).maybeSingle();
      if (error) fail("read processed events", error);
      return !!data;
    },
    async markEventProcessed(eventId, type) {
      const { error } = await supabase.from("stripe_webhook_events").upsert({ id: eventId, type }, { onConflict: "id", ignoreDuplicates: true });
      if (error) fail("record the event", error);
    },
  };
}

/**
 * The signed-in user's subscription, read with their own session (RLS limits
 * it to their row). Errors count as "no subscription", which keeps access
 * closed rather than open.
 */
export async function loadOwnSubscription(supabase: SupabaseClient, userId: string): Promise<SubscriptionRecord | null> {
  const { data, error } = await supabase.from("subscriptions").select(SUBSCRIPTION_COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) {
    console.error("Could not read the subscription:", error.code ?? error.message);
    return null;
  }
  return (data as SubscriptionRecord | null) ?? null;
}
