import assert from "node:assert/strict";
import { test } from "node:test";
import { HANDLED_EVENTS, handleStripeEvent, invoiceSubscriptionId, processWebhookEvent, syncCheckoutSession } from "@/libs/billing/webhook";
import type Stripe from "stripe";
import { MemoryStore, OTHER_USER_ID, USER_ID, fakeStripe, stripeEvent, stripeSubscription, subscriptionRecord } from "../../helpers/billing";

function deps(subscriptions: Record<string, Stripe.Subscription>, store = new MemoryStore()) {
  return { stripe: fakeStripe({ subscriptions }), store };
}

function checkoutSession(overrides: Record<string, unknown> = {}): Stripe.Checkout.Session {
  return {
    id: "cs_test_1",
    object: "checkout.session",
    mode: "subscription",
    status: "complete",
    subscription: "sub_1",
    customer: "cus_1",
    client_reference_id: USER_ID,
    metadata: {},
    consent: { terms_of_service: "accepted", promotions: null },
    created: 1_798_761_000,
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

function invoice(subscription: string | null): Stripe.Invoice {
  return {
    id: "in_1",
    object: "invoice",
    parent: subscription ? { type: "subscription_details", subscription_details: { subscription } } : null,
  } as unknown as Stripe.Invoice;
}

test("handles every subscription and invoice event it should", () => {
  assert.deepEqual([...HANDLED_EVENTS].sort(), [
    "checkout.session.completed",
    "customer.subscription.created",
    "customer.subscription.deleted",
    "customer.subscription.updated",
    "invoice.paid",
    "invoice.payment_failed",
  ]);
});

test("checkout.session.completed saves the new subscription and the withdrawal consent", async () => {
  const d = deps({ sub_1: stripeSubscription({ status: "trialing" }) });
  const result = await handleStripeEvent(stripeEvent("checkout.session.completed", checkoutSession()), d);
  assert.deepEqual(result, { outcome: "saved", userId: USER_ID, status: "trialing" });
  const row = await d.store.getByUser(USER_ID);
  assert.equal(row?.stripe_customer_id, "cus_1");
  assert.equal(row?.status, "trialing");
  assert.equal(row?.withdrawal_consent_at, "2027-01-01T00:00:00.000Z", "consent time is the event time");
});

test("checkout without accepted consent stores no consent time", async () => {
  const d = deps({ sub_1: stripeSubscription() });
  await syncCheckoutSession(checkoutSession({ consent: null }), d);
  assert.equal((await d.store.getByUser(USER_ID))?.withdrawal_consent_at, undefined);
});

test("checkout falls back to client_reference_id when the subscription has no user metadata", async () => {
  const d = deps({ sub_1: stripeSubscription({ metadata: {} }) });
  const result = await syncCheckoutSession(checkoutSession({ client_reference_id: OTHER_USER_ID }), d);
  assert.deepEqual(result, { outcome: "saved", userId: OTHER_USER_ID, status: "active" });
});

test("one-off payments and unfinished checkouts are ignored", async () => {
  const d = deps({});
  assert.equal((await syncCheckoutSession(checkoutSession({ mode: "payment" }), d)).outcome, "ignored");
  assert.equal((await syncCheckoutSession(checkoutSession({ subscription: null }), d)).outcome, "ignored");
  assert.equal(d.store.upserts.length, 0);
});

test("subscription events re-read the subscription from Stripe instead of trusting the payload", async () => {
  const fresh = stripeSubscription({ status: "past_due" });
  const d = deps({ sub_1: fresh });
  const stalePayload = stripeSubscription({ status: "active" });
  for (const type of ["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"]) {
    const result = await handleStripeEvent(stripeEvent(type, stalePayload), d);
    assert.deepEqual(result, { outcome: "saved", userId: USER_ID, status: "past_due" }, type);
  }
  assert.equal(d.stripe.calls.filter((c) => c.method === "subscriptions.retrieve").length, 3);
});

test("a deleted subscription is stored as canceled, which locks the workspace", async () => {
  const store = new MemoryStore([subscriptionRecord({ status: "active" })]);
  const d = deps({ sub_1: stripeSubscription({ status: "canceled", ended_at: 1_801_440_000 }) }, store);
  await handleStripeEvent(stripeEvent("customer.subscription.deleted", { id: "sub_1" }), d);
  const row = await store.getByUser(USER_ID);
  assert.equal(row?.status, "canceled");
  assert.equal(row?.ended_at, "2027-02-01T00:00:00.000Z");
});

test("invoice.payment_failed syncs the past_due status; invoice.paid clears it", async () => {
  const subs = { sub_1: stripeSubscription({ status: "past_due" }) };
  const d = deps(subs);
  await handleStripeEvent(stripeEvent("invoice.payment_failed", invoice("sub_1")), d);
  assert.equal((await d.store.getByUser(USER_ID))?.status, "past_due");

  subs.sub_1 = stripeSubscription({ status: "active" });
  await handleStripeEvent(stripeEvent("invoice.paid", invoice("sub_1")), d);
  assert.equal((await d.store.getByUser(USER_ID))?.status, "active");
});

test("unpaid subscriptions are synced so access closes", async () => {
  const d = deps({ sub_1: stripeSubscription({ status: "unpaid" }) });
  await handleStripeEvent(stripeEvent("invoice.payment_failed", invoice("sub_1")), d);
  assert.equal((await d.store.getByUser(USER_ID))?.status, "unpaid");
});

test("invoices that aren't for a subscription are ignored", async () => {
  const d = deps({});
  assert.equal((await handleStripeEvent(stripeEvent("invoice.paid", invoice(null)), d)).outcome, "ignored");
  assert.equal(invoiceSubscriptionId(invoice("sub_9")), "sub_9");
  assert.equal(invoiceSubscriptionId({ parent: { subscription_details: { subscription: { id: "sub_x" } } } } as unknown as Stripe.Invoice), "sub_x");
});

test("finds the user by customer when metadata is missing", async () => {
  const store = new MemoryStore([subscriptionRecord({ user_id: OTHER_USER_ID, stripe_customer_id: "cus_1" })]);
  const d = deps({ sub_1: stripeSubscription({ metadata: {} }) }, store);
  const result = await handleStripeEvent(stripeEvent("customer.subscription.updated", { id: "sub_1" }), d);
  assert.deepEqual(result, { outcome: "saved", userId: OTHER_USER_ID, status: "active" });
});

test("subscriptions that belong to no app user are ignored, not guessed", async () => {
  const d = deps({ sub_1: stripeSubscription({ metadata: { user_id: "not-a-uuid" } }) });
  const result = await handleStripeEvent(stripeEvent("customer.subscription.updated", { id: "sub_1" }), d);
  assert.equal(result.outcome, "ignored");
  assert.equal(d.store.upserts.length, 0);
});

test("a late event for an old subscription keeps the user's current plan", async () => {
  const store = new MemoryStore([subscriptionRecord({ stripe_subscription_id: "sub_new", status: "active" })]);
  const d = deps({ sub_old: stripeSubscription({ id: "sub_old", status: "canceled" }) }, store);
  const result = await handleStripeEvent(stripeEvent("customer.subscription.deleted", { id: "sub_old" }), d);
  assert.deepEqual(result, { outcome: "kept-existing", userId: USER_ID });
  assert.equal((await store.getByUser(USER_ID))?.stripe_subscription_id, "sub_new");
});

test("out-of-order events still leave the latest state", async () => {
  // Stripe sends "updated" (now canceling) before "created" arrives; both read the same fresh state.
  const d = deps({ sub_1: stripeSubscription({ cancel_at_period_end: true }) });
  await handleStripeEvent(stripeEvent("customer.subscription.updated", { id: "sub_1" }, "evt_2"), d);
  await handleStripeEvent(stripeEvent("customer.subscription.created", { id: "sub_1" }, "evt_1"), d);
  assert.equal((await d.store.getByUser(USER_ID))?.cancel_at_period_end, true);
});

test("duplicate deliveries are skipped without calling Stripe", async () => {
  const d = deps({ sub_1: stripeSubscription() });
  const event = stripeEvent("customer.subscription.updated", { id: "sub_1" }, "evt_dup");
  assert.deepEqual(await processWebhookEvent(event, d), { duplicate: false, result: { outcome: "saved", userId: USER_ID, status: "active" } });
  assert.deepEqual(await processWebhookEvent(event, d), { duplicate: true });
  assert.equal(d.stripe.calls.length, 1);
  assert.equal(d.store.events.get("evt_dup"), "customer.subscription.updated");
});

test("a failed event isn't marked processed, so Stripe's retry runs it again", async () => {
  const store = new MemoryStore();
  const d = { stripe: fakeStripe({ fail: true }), store };
  await assert.rejects(processWebhookEvent(stripeEvent("customer.subscription.updated", { id: "sub_1" }, "evt_fail"), d), /Stripe is down/);
  assert.equal(store.events.has("evt_fail"), false);
});

test("unhandled event types are acknowledged without touching storage", async () => {
  const store = new MemoryStore();
  const result = await processWebhookEvent(stripeEvent("customer.created", { id: "cus_1" }), { stripe: fakeStripe(), store });
  assert.equal(result.result?.outcome, "ignored");
  assert.equal(store.events.size, 0);
});

test("reads the subscription from older invoice payloads too", async () => {
  const legacy = { id: "in_old", object: "invoice", parent: null, subscription: "sub_1" } as unknown as Stripe.Invoice;
  assert.equal(invoiceSubscriptionId(legacy), "sub_1");
  const d = deps({ sub_1: stripeSubscription({ status: "past_due" }) });
  await handleStripeEvent(stripeEvent("invoice.payment_failed", legacy), d);
  assert.equal((await d.store.getByUser(USER_ID))?.status, "past_due");
});

test("a status Stripe adds later is saved as-is instead of failing the webhook", async () => {
  const d = deps({ sub_1: stripeSubscription({ status: "on_hold" }) });
  const result = await processWebhookEvent(stripeEvent("customer.subscription.updated", { id: "sub_1" }, "evt_new_status"), d);
  assert.deepEqual(result.result, { outcome: "saved", userId: USER_ID, status: "on_hold" });
  assert.equal(d.store.events.has("evt_new_status"), true, "acknowledged, so Stripe stops retrying");
});

test("finds the user through a customer saved before checkout", async () => {
  const store = new MemoryStore([], { [OTHER_USER_ID]: "cus_1" });
  const d = deps({ sub_1: stripeSubscription({ metadata: {} }) }, store);
  const result = await handleStripeEvent(stripeEvent("customer.subscription.created", { id: "sub_1" }), d);
  assert.deepEqual(result, { outcome: "saved", userId: OTHER_USER_ID, status: "active" });
});
