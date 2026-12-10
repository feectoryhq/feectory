import assert from "node:assert/strict";
import { test } from "node:test";
import { intervalForPrice, isUserId, shouldReplace, toIso, toSubscriptionRecord } from "@/libs/billing/subscription";
import { USER_ID, billingConfig, stripeSubscription, subscriptionRecord } from "../../helpers/billing";

test("maps a Stripe subscription to a row, reading period dates from the item", () => {
  const record = toSubscriptionRecord(
    stripeSubscription({ status: "trialing", trial_start: 1_798_761_600, trial_end: 1_799_971_200, cancel_at_period_end: true, livemode: true }),
    USER_ID,
  );
  assert.deepEqual(record, {
    user_id: USER_ID,
    stripe_customer_id: "cus_1",
    stripe_subscription_id: "sub_1",
    status: "trialing",
    price_id: "price_monthly",
    plan_interval: "month",
    trial_start: "2027-01-01T00:00:00.000Z",
    trial_end: "2027-01-15T00:00:00.000Z",
    current_period_start: "2027-01-01T00:00:00.000Z",
    current_period_end: "2027-02-01T00:00:00.000Z",
    cancel_at_period_end: true,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    livemode: true,
  });
});

test("accepts an expanded customer object and unusual intervals", () => {
  const record = toSubscriptionRecord(
    stripeSubscription({
      customer: { id: "cus_expanded" },
      items: { data: [{ price: { id: "price_weekly", recurring: { interval: "week" } } }] },
    }),
    USER_ID,
  );
  assert.equal(record.stripe_customer_id, "cus_expanded");
  assert.equal(record.plan_interval, null);
  assert.equal(record.current_period_end, null);
});

test("converts Stripe timestamps and ignores missing ones", () => {
  assert.equal(toIso(0), "1970-01-01T00:00:00.000Z");
  assert.equal(toIso(null), null);
  assert.equal(toIso(undefined), null);
  assert.equal(toIso(Number.NaN), null);
});

test("only accepts UUIDs as user ids", () => {
  assert.equal(isUserId(USER_ID), true);
  assert.equal(isUserId("not-a-uuid"), false);
  assert.equal(isUserId("11111111-1111-4111-8111-111111111111; drop table"), false);
  assert.equal(isUserId(undefined), false);
});

test("updates to the stored subscription always replace it", () => {
  const existing = subscriptionRecord({ status: "active" });
  assert.equal(shouldReplace(existing, subscriptionRecord({ status: "canceled" })), true);
  assert.equal(shouldReplace(null, subscriptionRecord({ status: "canceled" })), true);
});

test("a stale event for an old subscription never replaces a working one", () => {
  const current = subscriptionRecord({ stripe_subscription_id: "sub_new", status: "active" });
  assert.equal(shouldReplace(current, subscriptionRecord({ stripe_subscription_id: "sub_old", status: "canceled" })), false);
  // A new working subscription replaces an ended one…
  const ended = subscriptionRecord({ stripe_subscription_id: "sub_old", status: "canceled" });
  assert.equal(shouldReplace(ended, subscriptionRecord({ stripe_subscription_id: "sub_new", status: "trialing" })), true);
  // …and between two dead ones the latest wins.
  assert.equal(shouldReplace(ended, subscriptionRecord({ stripe_subscription_id: "sub_new", status: "incomplete_expired" })), true);
});

test("matches a price to its configured interval", () => {
  const config = billingConfig();
  assert.equal(intervalForPrice(config, "price_monthly"), "monthly");
  assert.equal(intervalForPrice(config, "price_yearly"), "yearly");
  assert.equal(intervalForPrice(config, "price_legacy"), null);
  assert.equal(intervalForPrice(config, null), null);
});
