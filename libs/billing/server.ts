// Server entry point for billing: reads the environment and wires the real
// Stripe and Supabase clients into the handlers. Importing it from a client
// component fails the build, so Stripe and service-role keys stay on the server.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPilotAccess } from "@/libs/pilot-access";
import { createAdminClient } from "@/libs/supabase/admin";
import { createClient } from "@/libs/supabase/server";
import { canUseWorkspace, isEntitledStatus } from "./access";
import { availableIntervals, isBillingEnabled, parseBillingConfig, type BillingConfig, type BillingSettings } from "./config";
import { formatPrice, type BillingView, type PlanOption } from "./display";
import type { UserBillingDeps, WebhookRouteDeps } from "./handlers";
import { createStripeClient, type StripeApi } from "./stripe";
import { createSupabaseSubscriptionStore, intervalForPrice, loadOwnSubscription, type SubscriptionRecord } from "./subscription";
import { syncCheckoutSession } from "./webhook";

export function getBillingSettings(): BillingSettings {
  return parseBillingConfig(process.env);
}

export function billingEnabled(): boolean {
  return isBillingEnabled(process.env);
}

const stripeClients = new Map<string, StripeApi>();

function stripeFor(config: BillingConfig): StripeApi {
  let client = stripeClients.get(config.secretKey);
  if (!client) {
    client = createStripeClient(config.secretKey) as unknown as StripeApi;
    stripeClients.set(config.secretKey, client);
  }
  return client;
}

function adminStore(config: BillingConfig) {
  return createSupabaseSubscriptionStore(createAdminClient(config.serviceRoleKey));
}

async function currentUser(supabase: SupabaseClient) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** Dependencies for the checkout and portal routes. */
export async function userBillingDeps(): Promise<UserBillingDeps> {
  const supabase = await createClient();
  return {
    loadSettings: getBillingSettings,
    stripe: stripeFor,
    getUser: () => currentUser(supabase),
    loadSubscription: (userId) => loadOwnSubscription(supabase, userId),
    store: adminStore,
  };
}

/** Dependencies for the webhook route. */
export function webhookDeps(): WebhookRouteDeps {
  return { loadSettings: getBillingSettings, stripe: stripeFor, store: adminStore };
}

/** Server-side plan check for API routes such as /api/media. */
export async function currentUserCanUseWorkspace(): Promise<boolean> {
  const supabase = await createClient();
  const user = await currentUser(supabase);
  return canUseWorkspace({
    user,
    billingEnabled: billingEnabled(),
    loadStatus: async () => (user ? (await loadOwnSubscription(supabase, user.id))?.status ?? null : null),
  });
}

async function planOptions(config: BillingConfig): Promise<PlanOption[]> {
  const stripe = stripeFor(config);
  return Promise.all(
    availableIntervals(config).map(async (interval) => {
      try {
        const price = await stripe.prices.retrieve(config.prices[interval]!);
        return { interval, price: formatPrice(price.unit_amount, price.currency, interval) };
      } catch (e) {
        console.error(`Could not load the ${interval} price:`, e instanceof Error ? e.message : e);
        return { interval, price: null };
      }
    }),
  );
}

/**
 * After Stripe Checkout, the webhook may not have arrived yet. Look the
 * session up directly so the user sees their plan straight away. Only a
 * session created for this user is accepted.
 */
async function syncReturningCheckout(config: BillingConfig, sessionId: string, userId: string): Promise<boolean> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return false;
  try {
    const stripe = stripeFor(config);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.client_reference_id !== userId || session.status !== "complete") return false;
    const result = await syncCheckoutSession(session, { stripe, store: adminStore(config) });
    return result.outcome === "saved";
  } catch (e) {
    console.error("Could not sync the returning checkout:", e instanceof Error ? e.message : e);
    return false;
  }
}

function summarize(config: BillingConfig, row: SubscriptionRecord) {
  const configured = intervalForPrice(config, row.price_id);
  return {
    status: row.status,
    interval: configured ?? (row.plan_interval === "month" ? "monthly" : row.plan_interval === "year" ? "yearly" : null),
    trialEnd: row.trial_end,
    currentPeriodEnd: row.current_period_end,
    cancelAtPeriodEnd: row.cancel_at_period_end,
    cancelAt: row.cancel_at,
    endedAt: row.ended_at,
  } as const;
}

/** Everything the billing settings page shows, for the signed-in user. */
export async function loadBillingView(params: { checkout?: string; sessionId?: string }): Promise<BillingView> {
  let settings: BillingSettings;
  try {
    settings = getBillingSettings();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return { mode: "unavailable" };
  }
  if (!settings.enabled) return { mode: "disabled" };

  const supabase = await createClient();
  const user = await currentUser(supabase);
  let row = user ? await loadOwnSubscription(supabase, user.id) : null;

  if (user && params.checkout === "success" && params.sessionId && !isEntitledStatus(row?.status)) {
    if (await syncReturningCheckout(settings, params.sessionId, user.id)) row = await loadOwnSubscription(supabase, user.id);
  }

  const comped = hasPilotAccess(user);
  return {
    mode: "enabled",
    comped,
    subscription: row ? summarize(settings, row) : null,
    // Prices are only shown to people who can subscribe.
    plans: comped || isEntitledStatus(row?.status) ? [] : await planOptions(settings),
    trialDays: row ? 0 : settings.trialDays,
    checkout: params.checkout === "success" || params.checkout === "canceled" ? params.checkout : null,
    automaticTax: settings.automaticTax,
  };
}
