import assert from "node:assert/strict";
import { test } from "node:test";
import Stripe from "stripe";
import { BillingConfigError, parseBillingConfig, type BillingEnv } from "@/libs/billing/config";
import {
  buildCheckoutParams,
  handleCheckoutRequest,
  handlePortalRequest,
  handleWebhookRequest,
  isSameOrigin,
  type UserBillingDeps,
  type WebhookRouteDeps,
} from "@/libs/billing/handlers";
import type { SubscriptionRecord } from "@/libs/billing/subscription";
import { BILLING_ENV, MemoryStore, USER_ID, WEBHOOK_SECRET, billingConfig, fakeStripe, stripeSubscription, subscriptionRecord, type FakeStripe } from "../../helpers/billing";

const ORIGIN = "https://app.example.com";
const user = { id: USER_ID, email: "customer@example.com" };

function post(path: string, body?: unknown, headers: Record<string, string> = { origin: ORIGIN }): Request {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

function userDeps(
  options: { env?: BillingEnv | null; signedIn?: boolean; email?: string; existing?: SubscriptionRecord | null; stripe?: FakeStripe; store?: MemoryStore } = {},
): UserBillingDeps & { stripeApi: FakeStripe; memory: MemoryStore } {
  const stripeApi = options.stripe ?? fakeStripe();
  const memory = options.store ?? new MemoryStore();
  return {
    stripeApi,
    memory,
    loadSettings: () => parseBillingConfig(options.env === null ? {} : { ...BILLING_ENV, ...options.env }),
    stripe: () => stripeApi,
    store: () => memory,
    getUser: async () => (options.signedIn === false ? null : { ...user, email: options.email ?? user.email }),
    loadSubscription: async () => options.existing ?? null,
  };
}

async function body(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

function created(stripe: FakeStripe, method: string): Record<string, unknown> {
  const call = stripe.calls.find((c) => c.method === method);
  assert.ok(call, `expected ${method}`);
  return call.args as Record<string, unknown>;
}

/* ---------- Checkout ---------- */

const input = { user, interval: "monthly" as const, customerId: "cus_1", trialEligible: true, origin: ORIGIN };

test("checkout: starts a subscription checkout for a new Stripe customer and returns its URL", async () => {
  const deps = userDeps({ env: { STRIPE_TRIAL_DAYS: "14" } });
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "yearly" }), deps);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await body(res), { url: "https://checkout.stripe.com/c/pay/cs_test_1" });

  // The customer is created and saved before checkout, keyed to the user.
  assert.deepEqual(created(deps.stripeApi, "customers.create"), {
    params: { email: "customer@example.com", metadata: { user_id: USER_ID } },
    options: { idempotencyKey: `feectory-customer-${USER_ID}` },
  });
  assert.equal(await deps.memory.getCustomerId(USER_ID), "cus_new_1");

  const params = created(deps.stripeApi, "checkout.sessions.create");
  assert.equal(params.mode, "subscription");
  assert.equal(params.customer, "cus_new_1");
  assert.equal(params.customer_email, undefined);
  assert.deepEqual(params.line_items, [{ price: "price_yearly", quantity: 1 }]);
  assert.equal(params.client_reference_id, USER_ID);
  assert.deepEqual(params.subscription_data, { metadata: { user_id: USER_ID }, trial_period_days: 14 });
  assert.equal(params.success_url, `${ORIGIN}/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  assert.equal(params.cancel_url, `${ORIGIN}/billing?checkout=canceled`);
});

test("checkout: reuses the customer saved earlier instead of creating another", async () => {
  const deps = userDeps({ store: new MemoryStore([], { [USER_ID]: "cus_saved" }) });
  await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  assert.equal(deps.stripeApi.calls.some((c) => c.method === "customers.create"), false);
  assert.equal(created(deps.stripeApi, "checkout.sessions.create").customer, "cus_saved");
});

test("checkout: two checkouts at once end up with one customer", async () => {
  const memory = new MemoryStore();
  const first = userDeps({ store: memory, stripe: fakeStripe({ customerPrefix: "cus_tab_a_" }) });
  const second = userDeps({ store: memory, stripe: fakeStripe({ customerPrefix: "cus_tab_b_" }) });
  // Both create a customer before either saves it; the first one saved wins.
  await Promise.all([
    handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), first),
    handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), second),
  ]);
  const customers = [first, second].map((d) => created(d.stripeApi, "checkout.sessions.create").customer);
  assert.deepEqual(customers, ["cus_tab_a_1", "cus_tab_a_1"]);
  assert.equal(await memory.getCustomerId(USER_ID), "cus_tab_a_1");
});

test("checkout: refuses when Stripe already has a working subscription the webhook hasn't saved yet", async () => {
  for (const status of ["active", "trialing", "past_due"] as const) {
    const stripe = fakeStripe({ customerSubscriptions: { cus_saved: [{ id: "sub_paid", status }] } });
    const deps = userDeps({ stripe, store: new MemoryStore([], { [USER_ID]: "cus_saved" }), existing: null });
    const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
    assert.equal(res.status, 409, status);
    assert.deepEqual(created(stripe, "subscriptions.list"), { customer: "cus_saved", status: "all", limit: 100 });
    assert.equal(stripe.calls.some((c) => c.method === "checkout.sessions.create"), false, status);
  }
});

test("checkout: ended subscriptions in Stripe allow a new one, without a second trial", async () => {
  const stripe = fakeStripe({ customerSubscriptions: { cus_saved: [{ id: "sub_old", status: "canceled" }] } });
  const deps = userDeps({ stripe, env: { STRIPE_TRIAL_DAYS: "14" }, store: new MemoryStore([], { [USER_ID]: "cus_saved" }) });
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  assert.equal(res.status, 200);
  assert.deepEqual(created(stripe, "checkout.sessions.create").subscription_data, { metadata: { user_id: USER_ID } });
});

test("checkout: closes checkouts left open in other tabs so only one can be paid", async () => {
  const stripe = fakeStripe({ openSessions: { cus_saved: ["cs_tab_1", "cs_tab_2"] } });
  const deps = userDeps({ stripe, store: new MemoryStore([], { [USER_ID]: "cus_saved" }) });
  await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  assert.deepEqual(created(stripe, "checkout.sessions.list"), { customer: "cus_saved", status: "open", limit: 100 });
  assert.deepEqual(
    stripe.calls.filter((c) => c.method === "checkout.sessions.expire").map((c) => c.args),
    ["cs_tab_1", "cs_tab_2"],
  );
  const order = stripe.calls.map((c) => c.method);
  assert.ok(order.lastIndexOf("checkout.sessions.expire") < order.indexOf("checkout.sessions.create"), "old sessions close before the new one opens");
});

test("checkout: pilot users and admins can't start a paid subscription", async () => {
  const saved = process.env.PILOT_EMAILS;
  process.env.PILOT_EMAILS = "pilot@example.com";
  try {
    const deps = userDeps({ email: "Pilot@Example.com" });
    const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
    assert.equal(res.status, 409);
    assert.equal(deps.stripeApi.calls.length, 0);
  } finally {
    if (saved === undefined) delete process.env.PILOT_EMAILS;
    else process.env.PILOT_EMAILS = saved;
  }
});

test("checkout: asks for EU withdrawal consent by default, linking the terms when SITE_URL is set", () => {
  const params = buildCheckoutParams(billingConfig(), input);
  assert.deepEqual(params.consent_collection, { terms_of_service: "required" });
  const message = (config: ReturnType<typeof billingConfig>) => {
    const text = buildCheckoutParams(config, input).custom_text?.terms_of_service_acceptance;
    return text && "message" in text ? text.message : "";
  };
  assert.match(message(billingConfig()), /right of withdrawal/);
  assert.doesNotMatch(message(billingConfig()), /\]\(/, "no link without a site URL");
  assert.match(message(billingConfig({ SITE_URL: "https://feectory.example" })), /\[Terms of Service\]\(https:\/\/feectory\.example\/tos\)/);
  assert.equal(message(billingConfig({ SITE_URL: "https://feectory.example", STRIPE_WITHDRAWAL_CONSENT_TEXT: "Custom." })), "Custom.");

  const off = buildCheckoutParams(billingConfig({ STRIPE_WITHDRAWAL_CONSENT: "false" }), input);
  assert.equal(off.consent_collection, undefined);
  assert.equal(off.custom_text, undefined);
});

test("checkout: turns on Stripe Tax, VAT number collection and address collection from config", () => {
  const plain = buildCheckoutParams(billingConfig(), input);
  assert.deepEqual(plain.automatic_tax, { enabled: false });
  assert.equal(plain.tax_id_collection, undefined);
  assert.equal(plain.billing_address_collection, "auto");
  assert.equal(plain.customer_update, undefined);

  const taxed = buildCheckoutParams(billingConfig({ STRIPE_AUTOMATIC_TAX: "true", STRIPE_TAX_ID_COLLECTION: "true" }), input);
  assert.deepEqual(taxed.automatic_tax, { enabled: true });
  assert.deepEqual(taxed.tax_id_collection, { enabled: true });
  assert.equal(taxed.billing_address_collection, "required");
  assert.deepEqual(taxed.customer_update, { address: "auto", name: "auto" });
});

test("checkout: a trial is only added when the user is eligible", () => {
  const config = billingConfig({ STRIPE_TRIAL_DAYS: "14" });
  assert.equal(buildCheckoutParams(config, input).subscription_data?.trial_period_days, 14);
  assert.equal(buildCheckoutParams(config, { ...input, trialEligible: false }).subscription_data?.trial_period_days, undefined);
});

test("checkout: a returning customer from our own table reuses that customer and gets no trial", async () => {
  const existing = subscriptionRecord({ status: "canceled", stripe_customer_id: "cus_old" });
  const deps = userDeps({ existing, env: { STRIPE_TRIAL_DAYS: "14" } });
  await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  const params = created(deps.stripeApi, "checkout.sessions.create");
  assert.equal(params.customer, "cus_old");
  assert.deepEqual(params.subscription_data, { metadata: { user_id: USER_ID } });
  assert.equal(deps.stripeApi.calls.some((c) => c.method === "customers.create"), false);
});

test("checkout: uses SITE_URL for return links when set", async () => {
  const deps = userDeps({ env: { SITE_URL: "https://feectory.example" } });
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  assert.equal(res.status, 200);
  assert.match(String(created(deps.stripeApi, "checkout.sessions.create").success_url), /^https:\/\/feectory\.example\/billing\?/);
});

test("checkout: rejects a missing or unconfigured interval", async () => {
  for (const payload of [{}, { interval: "weekly" }, { interval: ["monthly"] }]) {
    const res = await handleCheckoutRequest(post("/api/billing/checkout", payload), userDeps());
    assert.equal(res.status, 400, JSON.stringify(payload));
  }
  const yearlyMissing = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "yearly" }), userDeps({ env: { STRIPE_PRICE_YEARLY: "" } }));
  assert.equal(yearlyMissing.status, 400);
});

test("checkout: rejects bodies that aren't a JSON object", async () => {
  assert.equal((await handleCheckoutRequest(post("/api/billing/checkout", "{not json"), userDeps())).status, 400);
  assert.equal((await handleCheckoutRequest(post("/api/billing/checkout", "[1]"), userDeps())).status, 400);
});

test("checkout: signed-out users get 401", async () => {
  const deps = userDeps({ signedIn: false });
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
  assert.equal(res.status, 401);
  assert.equal(deps.stripeApi.calls.length, 0);
});

test("checkout: users with a working plan are sent to the portal instead", async () => {
  for (const status of ["active", "trialing", "past_due"]) {
    const deps = userDeps({ existing: subscriptionRecord({ status }) });
    const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps);
    assert.equal(res.status, 409, status);
    assert.equal(deps.stripeApi.calls.length, 0);
  }
});

test("checkout: cross-site requests are refused before anything else", async () => {
  const deps = userDeps();
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }, { origin: "https://evil.example" }), deps);
  assert.equal(res.status, 403);
  const noOrigin = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }, {}), deps);
  assert.equal(noOrigin.status, 403);
  assert.equal(deps.stripeApi.calls.length, 0);
});

test("same-origin check accepts the request origin, SITE_URL and same-origin fetch metadata", () => {
  const config = billingConfig({ SITE_URL: "https://feectory.example" });
  assert.equal(isSameOrigin(post("/x", {}, { origin: ORIGIN }), config), true);
  assert.equal(isSameOrigin(post("/x", {}, { origin: "https://feectory.example" }), config), true);
  assert.equal(isSameOrigin(post("/x", {}, { "sec-fetch-site": "same-origin" }), config), true);
  assert.equal(isSameOrigin(post("/x", {}, { "sec-fetch-site": "cross-site" }), config), false);
  assert.equal(isSameOrigin(post("/x", {}, { origin: "null" }), config), false);
});

test("checkout: Stripe failures become a 502 without details", async () => {
  const res = await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), userDeps({ stripe: fakeStripe({ fail: true }) }));
  assert.equal(res.status, 502);
  assert.doesNotMatch(String((await body(res)).error), /Stripe is down/);
});

test("checkout and portal are 404 when billing is off (self-hosted mode)", async () => {
  const deps = userDeps({ env: null });
  assert.equal((await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps)).status, 404);
  assert.equal((await handlePortalRequest(post("/api/billing/portal", {}), deps)).status, 404);
  assert.equal(deps.stripeApi.calls.length, 0);
});

test("checkout and portal are 503 when billing is half configured", async () => {
  const deps = userDeps({ env: { STRIPE_WEBHOOK_SECRET: "" } });
  assert.throws(() => deps.loadSettings(), BillingConfigError);
  assert.equal((await handleCheckoutRequest(post("/api/billing/checkout", { interval: "monthly" }), deps)).status, 503);
  assert.equal((await handlePortalRequest(post("/api/billing/portal", {}), deps)).status, 503);
});

/* ---------- Portal ---------- */

test("portal: opens the customer's portal and returns to settings", async () => {
  const deps = userDeps({ existing: subscriptionRecord({ status: "active" }), env: { STRIPE_PORTAL_CONFIGURATION_ID: "bpc_1" } });
  const res = await handlePortalRequest(post("/api/billing/portal"), deps);
  assert.equal(res.status, 200);
  assert.deepEqual(await body(res), { url: "https://billing.stripe.com/p/session/test_1" });
  assert.deepEqual(created(deps.stripeApi, "billingPortal.sessions.create"), {
    customer: "cus_1",
    return_url: `${ORIGIN}/dashboard/settings`,
    configuration: "bpc_1",
  });
});

test("portal: can open straight at the payment method form for failed payments", async () => {
  const deps = userDeps({ existing: subscriptionRecord({ status: "past_due" }) });
  await handlePortalRequest(post("/api/billing/portal", { flow: "payment_method_update" }), deps);
  assert.deepEqual(created(deps.stripeApi, "billingPortal.sessions.create").flow_data, { type: "payment_method_update" });
});

test("portal: ignores flows it doesn't allow", async () => {
  const deps = userDeps({ existing: subscriptionRecord() });
  await handlePortalRequest(post("/api/billing/portal", { flow: "subscription_cancel" }), deps);
  assert.equal(created(deps.stripeApi, "billingPortal.sessions.create").flow_data, undefined);
});

test("portal: works for a customer saved before their first subscription", async () => {
  const deps = userDeps({ existing: null, store: new MemoryStore([], { [USER_ID]: "cus_saved" }) });
  const res = await handlePortalRequest(post("/api/billing/portal"), deps);
  assert.equal(res.status, 200);
  assert.equal(created(deps.stripeApi, "billingPortal.sessions.create").customer, "cus_saved");
});

test("portal: needs a signed-in user with a Stripe customer", async () => {
  assert.equal((await handlePortalRequest(post("/api/billing/portal"), userDeps({ signedIn: false }))).status, 401);
  assert.equal((await handlePortalRequest(post("/api/billing/portal"), userDeps({ existing: null }))).status, 409);
  assert.equal((await handlePortalRequest(post("/api/billing/portal", {}, { origin: "https://evil.example" }), userDeps({ existing: subscriptionRecord() }))).status, 403);
});

test("portal: Stripe failures become a 502", async () => {
  const res = await handlePortalRequest(post("/api/billing/portal"), userDeps({ existing: subscriptionRecord(), stripe: fakeStripe({ fail: true }) }));
  assert.equal(res.status, 502);
});

/* ---------- Webhook ---------- */

function webhookDeps(options: { env?: BillingEnv | null; store?: MemoryStore; stripe?: FakeStripe } = {}): WebhookRouteDeps & { store: () => MemoryStore } {
  const store = options.store ?? new MemoryStore();
  const stripe = options.stripe ?? fakeStripe({ subscriptions: { sub_1: stripeSubscription({ status: "past_due" }) } });
  return {
    loadSettings: () => parseBillingConfig(options.env === null ? {} : { ...BILLING_ENV, ...options.env }),
    stripe: () => stripe,
    store: () => store,
  };
}

const eventPayload = (id = "evt_signed", type = "customer.subscription.updated") =>
  JSON.stringify({ id, object: "event", type, created: 1_798_761_600, data: { object: { id: "sub_1", object: "subscription" } } });

async function signedRequest(payload: string, secret = WEBHOOK_SECRET, timestamp?: number): Promise<Request> {
  const signature = await Stripe.webhooks.generateTestHeaderStringAsync({
    payload,
    secret,
    timestamp,
    cryptoProvider: Stripe.createSubtleCryptoProvider(),
  });
  return new Request(`${ORIGIN}/api/billing/webhook`, { method: "POST", headers: { "stripe-signature": signature }, body: payload });
}

test("webhook: verifies the signature with SubtleCrypto and syncs the subscription", async () => {
  const deps = webhookDeps();
  const res = await handleWebhookRequest(await signedRequest(eventPayload()), deps);
  assert.equal(res.status, 200);
  assert.deepEqual(await body(res), { received: true, duplicate: false });
  assert.equal((await deps.store().getByUser(USER_ID))?.status, "past_due");
});

test("webhook: a replayed delivery is acknowledged as a duplicate", async () => {
  const deps = webhookDeps();
  await handleWebhookRequest(await signedRequest(eventPayload("evt_twice")), deps);
  const again = await handleWebhookRequest(await signedRequest(eventPayload("evt_twice")), deps);
  assert.deepEqual(await body(again), { received: true, duplicate: true });
  assert.equal(deps.store().upserts.length, 1);
});

test("webhook: rejects missing, wrong, tampered and expired signatures", async () => {
  const deps = webhookDeps();
  const payload = eventPayload();

  const unsigned = new Request(`${ORIGIN}/api/billing/webhook`, { method: "POST", body: payload });
  assert.equal((await handleWebhookRequest(unsigned, deps)).status, 400);

  assert.equal((await handleWebhookRequest(await signedRequest(payload, "whsec_someone_else"), deps)).status, 400);

  const good = await signedRequest(payload);
  const tampered = new Request(good.url, { method: "POST", headers: good.headers, body: payload.replace("past_due", "active").replace("evt_signed", "evt_forged") });
  assert.equal((await handleWebhookRequest(tampered, deps)).status, 400);

  const oneHourAgo = Math.floor(Date.now() / 1000) - 3600;
  assert.equal((await handleWebhookRequest(await signedRequest(payload, WEBHOOK_SECRET, oneHourAgo), deps)).status, 400);

  assert.equal(deps.store().upserts.length, 0);
});

test("webhook: processing errors return 500 so Stripe retries", async () => {
  const deps = webhookDeps({ stripe: fakeStripe({ fail: true }) });
  const res = await handleWebhookRequest(await signedRequest(eventPayload("evt_retry")), deps);
  assert.equal(res.status, 500);
  assert.equal(deps.store().events.has("evt_retry"), false);
});

test("webhook: unrelated events are acknowledged", async () => {
  const deps = webhookDeps();
  const res = await handleWebhookRequest(await signedRequest(eventPayload("evt_other", "product.updated")), deps);
  assert.equal(res.status, 200);
  assert.equal(deps.store().upserts.length, 0);
});

test("webhook: 404 when billing is off and 503 when misconfigured", async () => {
  assert.equal((await handleWebhookRequest(await signedRequest(eventPayload()), webhookDeps({ env: null }))).status, 404);
  assert.equal((await handleWebhookRequest(await signedRequest(eventPayload()), webhookDeps({ env: { SUPABASE_SERVICE_ROLE_KEY: "" } }))).status, 503);
});
