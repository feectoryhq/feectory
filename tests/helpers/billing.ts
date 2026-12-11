// Fakes and fixtures for the billing tests. Nothing here talks to Stripe or Supabase.

import type Stripe from "stripe";
import { parseBillingConfig, type BillingConfig, type BillingEnv } from "@/libs/billing/config";
import type { StripeApi } from "@/libs/billing/stripe";
import type { SubscriptionRecord, SubscriptionStore } from "@/libs/billing/subscription";

export const USER_ID = "11111111-1111-4111-8111-111111111111";
export const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
export const WEBHOOK_SECRET = "whsec_test_secret";

export const BILLING_ENV: BillingEnv = {
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  STRIPE_PRICE_MONTHLY: "price_monthly",
  STRIPE_PRICE_YEARLY: "price_yearly",
  SUPABASE_SERVICE_ROLE_KEY: "service-role",
};

export function billingConfig(env: BillingEnv = {}): BillingConfig {
  const settings = parseBillingConfig({ ...BILLING_ENV, ...env });
  if (!settings.enabled) throw new Error("expected billing to be enabled");
  return settings;
}

/** A Stripe subscription as the API returns it, with only the fields billing reads. */
export function stripeSubscription(overrides: Partial<Record<string, unknown>> = {}): Stripe.Subscription {
  return {
    id: "sub_1",
    object: "subscription",
    customer: "cus_1",
    status: "active",
    metadata: { user_id: USER_ID },
    trial_start: null,
    trial_end: null,
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    livemode: false,
    items: {
      object: "list",
      data: [
        {
          id: "si_1",
          current_period_start: 1_798_761_600, // 2027-01-01
          current_period_end: 1_801_440_000, // 2027-02-01
          price: { id: "price_monthly", recurring: { interval: "month" } },
        },
      ],
    },
    ...overrides,
  } as unknown as Stripe.Subscription;
}

export function subscriptionRecord(overrides: Partial<SubscriptionRecord> = {}): SubscriptionRecord {
  return {
    user_id: USER_ID,
    stripe_customer_id: "cus_1",
    stripe_subscription_id: "sub_1",
    status: "active",
    price_id: "price_monthly",
    plan_interval: "month",
    trial_start: null,
    trial_end: null,
    current_period_start: "2027-01-01T00:00:00.000Z",
    current_period_end: "2027-02-01T00:00:00.000Z",
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    livemode: false,
    ...overrides,
  };
}

/** In-memory SubscriptionStore that records what happened. */
export class MemoryStore implements SubscriptionStore {
  rows = new Map<string, SubscriptionRecord>();
  customers = new Map<string, string>();
  events = new Map<string, string>();
  upserts: SubscriptionRecord[] = [];

  constructor(rows: SubscriptionRecord[] = [], customers: Record<string, string> = {}) {
    for (const row of rows) this.rows.set(row.user_id, row);
    for (const [userId, customerId] of Object.entries(customers)) this.customers.set(userId, customerId);
  }
  async getByUser(userId: string) {
    return this.rows.get(userId) ?? null;
  }
  async getCustomerId(userId: string) {
    return this.customers.get(userId) ?? null;
  }
  async claimCustomerId(userId: string, customerId: string) {
    // Like the database's insert-if-missing: the first customer saved wins.
    if (!this.customers.has(userId)) this.customers.set(userId, customerId);
    return this.customers.get(userId)!;
  }
  async findUserIdByCustomer(customerId: string) {
    for (const [userId, id] of this.customers) if (id === customerId) return userId;
    for (const row of this.rows.values()) if (row.stripe_customer_id === customerId) return row.user_id;
    return null;
  }
  async upsert(record: SubscriptionRecord) {
    this.upserts.push(record);
    const previous = this.rows.get(record.user_id);
    this.rows.set(record.user_id, { ...previous, ...record });
  }
  async hasProcessedEvent(eventId: string) {
    return this.events.has(eventId);
  }
  async markEventProcessed(eventId: string, type: string) {
    this.events.set(eventId, type);
  }
}

export interface FakeStripe extends StripeApi {
  calls: { method: string; args: unknown }[];
}

/** Fake Stripe API. `subscriptions` maps ids to what `retrieve` returns. */
export function fakeStripe(
  options: {
    subscriptions?: Record<string, Stripe.Subscription>;
    sessions?: Record<string, Stripe.Checkout.Session>;
    prices?: Record<string, Partial<Stripe.Price>>;
    /** What `subscriptions.list` returns for each customer. */
    customerSubscriptions?: Record<string, { id: string; status: Stripe.Subscription.Status }[]>;
    /** What `checkout.sessions.list` returns for each customer. */
    openSessions?: Record<string, string[]>;
    /** Prefix for customers this fake creates (default "cus_new_"). */
    customerPrefix?: string;
    fail?: boolean;
  } = {},
): FakeStripe {
  let customers = 0;
  const calls: FakeStripe["calls"] = [];
  const maybeFail = () => {
    if (options.fail) throw new Error("Stripe is down");
  };
  return {
    calls,
    customers: {
      async create(params, requestOptions) {
        calls.push({ method: "customers.create", args: { params, options: requestOptions } });
        maybeFail();
        customers += 1;
        return { id: `${options.customerPrefix ?? "cus_new_"}${customers}` };
      },
    },
    subscriptions: {
      async list(params) {
        calls.push({ method: "subscriptions.list", args: params });
        maybeFail();
        return { data: options.customerSubscriptions?.[String(params.customer)] ?? [] };
      },
      async retrieve(id) {
        calls.push({ method: "subscriptions.retrieve", args: id });
        maybeFail();
        const sub = options.subscriptions?.[id];
        if (!sub) throw new Error(`No such subscription: ${id}`);
        return sub;
      },
    },
    checkout: {
      sessions: {
        async create(params) {
          calls.push({ method: "checkout.sessions.create", args: params });
          maybeFail();
          return { id: "cs_test_1", url: "https://checkout.stripe.com/c/pay/cs_test_1" };
        },
        async list(params) {
          calls.push({ method: "checkout.sessions.list", args: params });
          maybeFail();
          return { data: (options.openSessions?.[String(params.customer)] ?? []).map((id) => ({ id, status: "open" as const })) };
        },
        async expire(id) {
          calls.push({ method: "checkout.sessions.expire", args: id });
          maybeFail();
          return { id, status: "expired" };
        },
        async retrieve(id) {
          calls.push({ method: "checkout.sessions.retrieve", args: id });
          maybeFail();
          const session = options.sessions?.[id];
          if (!session) throw new Error(`No such session: ${id}`);
          return session;
        },
      },
    },
    billingPortal: {
      sessions: {
        async create(params) {
          calls.push({ method: "billingPortal.sessions.create", args: params });
          maybeFail();
          return { url: "https://billing.stripe.com/p/session/test_1" };
        },
      },
    },
    prices: {
      async retrieve(id) {
        calls.push({ method: "prices.retrieve", args: id });
        maybeFail();
        return (options.prices?.[id] ?? { id, unit_amount: 1200, currency: "eur" }) as Stripe.Price;
      },
    },
  };
}

/** A Stripe event envelope around `object`. */
export function stripeEvent(type: string, object: unknown, id = "evt_1", created = 1_798_761_600): Stripe.Event {
  return { id, object: "event", type, created, data: { object }, livemode: false, api_version: "2026-11-18.endive" } as unknown as Stripe.Event;
}
