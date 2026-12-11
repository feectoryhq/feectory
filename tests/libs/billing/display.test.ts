import assert from "node:assert/strict";
import { test } from "node:test";
import { billingSections, describeSubscription, formatDate, formatPrice, planName, type BillingView, type SubscriptionSummary } from "@/libs/billing/display";

function summary(overrides: Partial<SubscriptionSummary> = {}): SubscriptionSummary {
  return {
    status: "active",
    interval: "monthly",
    trialEnd: null,
    currentPeriodEnd: "2027-02-01T00:00:00.000Z",
    cancelAtPeriodEnd: false,
    cancelAt: null,
    endedAt: null,
    ...overrides,
  };
}

test("formats dates in UTC and skips bad ones", () => {
  assert.equal(formatDate("2027-02-01T00:00:00.000Z"), "Feb 1, 2027");
  assert.equal(formatDate("2027-01-31T23:30:00.000Z"), "Jan 31, 2027");
  assert.equal(formatDate(null), null);
  assert.equal(formatDate("soon"), null);
});

test("formats Stripe amounts in minor units, including zero-decimal currencies", () => {
  assert.equal(formatPrice(1200, "eur", "monthly"), "€12.00 per month");
  assert.equal(formatPrice(12000, "usd", "yearly"), "$120.00 per year");
  assert.equal(formatPrice(1500, "jpy", "monthly"), "¥1,500 per month");
  assert.equal(formatPrice(null, "eur", "monthly"), null, "metered or tiered prices have no unit amount");
  assert.equal(formatPrice(1200, "not-a-currency", "monthly"), null);
});

test("names plans by interval", () => {
  assert.equal(planName("monthly"), "Monthly plan");
  assert.equal(planName("yearly"), "Yearly plan");
  assert.equal(planName(null), "Subscription");
});

test("an active plan shows its renewal date", () => {
  assert.deepEqual(describeSubscription(summary()), { statusLabel: "Active", tone: "success", detail: "Renews Feb 1, 2027", warning: null });
});

test("a plan set to cancel shows when access ends", () => {
  const atPeriodEnd = describeSubscription(summary({ cancelAtPeriodEnd: true }));
  assert.equal(atPeriodEnd.statusLabel, "Canceling");
  assert.equal(atPeriodEnd.detail, "Ends Feb 1, 2027; you keep access until then");
  const atDate = describeSubscription(summary({ cancelAt: "2027-01-20T00:00:00.000Z" }));
  assert.equal(atDate.detail, "Ends Jan 20, 2027; you keep access until then");
});

test("a trial shows when it ends", () => {
  const trial = describeSubscription(summary({ status: "trialing", trialEnd: "2027-01-15T00:00:00.000Z" }));
  assert.equal(trial.statusLabel, "Free trial");
  assert.equal(trial.detail, "Free trial ends Jan 15, 2027, then billing starts");
  const canceled = describeSubscription(summary({ status: "trialing", trialEnd: "2027-01-15T00:00:00.000Z", cancelAtPeriodEnd: true }));
  assert.equal(canceled.detail, "Free trial ends Jan 15, 2027; the plan won't renew");
});

test("failed payments ask the user to update their payment method", () => {
  const pastDue = describeSubscription(summary({ status: "past_due" }));
  assert.equal(pastDue.tone, "warning");
  assert.equal(pastDue.statusLabel, "Payment failed");
  assert.match(pastDue.warning ?? "", /keep access/);
  const unpaid = describeSubscription(summary({ status: "unpaid" }));
  assert.match(unpaid.warning ?? "", /locked/);
});

test("ended and unknown subscriptions say they aren't active", () => {
  assert.equal(describeSubscription(summary({ status: "canceled", endedAt: "2027-02-01T00:00:00.000Z" })).detail, "Ended Feb 1, 2027");
  assert.equal(describeSubscription(summary({ status: "canceled" })).detail, "This subscription has ended");
  assert.match(describeSubscription(summary({ status: "incomplete" })).warning ?? "", /Finish the payment/);
  assert.equal(describeSubscription(summary({ status: "paused" })).detail, "This subscription is not active");
  assert.equal(describeSubscription(summary({ status: "brand_new" })).statusLabel, "brand_new");
});

type EnabledView = Extract<BillingView, { mode: "enabled" }>;

function view(overrides: Partial<EnabledView> = {}): EnabledView {
  return { mode: "enabled", comped: false, subscription: null, plans: [{ interval: "monthly", price: "€12.00 per month" }], trialDays: 0, checkout: null, automaticTax: false, ...overrides };
}

test("a new user sees the subscribe card", () => {
  assert.deepEqual(billingSections(view()), {
    checkoutNotice: null,
    warning: null,
    showCurrentPlan: false,
    showPilotPlan: false,
    showSubscribe: true,
    hasAccess: false,
  });
});

test("while a just-paid checkout is being confirmed, the subscribe card is hidden", () => {
  const pending = billingSections(view({ checkout: "success" }));
  assert.equal(pending.checkoutNotice, "pending");
  assert.equal(pending.showSubscribe, false);
  // Same when an old, ended subscription is still the one on file.
  const returning = billingSections(view({ checkout: "success", subscription: summary({ status: "canceled" }) }));
  assert.equal(returning.checkoutNotice, "pending");
  assert.equal(returning.showSubscribe, false);
});

test("once the webhook lands, the success notice confirms the plan", () => {
  const done = billingSections(view({ checkout: "success", subscription: summary({ status: "trialing" }), plans: [] }));
  assert.equal(done.checkoutNotice, "subscribed");
  assert.equal(done.showCurrentPlan, true);
  assert.equal(done.showSubscribe, false);
  assert.equal(done.hasAccess, true);
});

test("a canceled checkout still offers to subscribe", () => {
  const canceled = billingSections(view({ checkout: "canceled" }));
  assert.equal(canceled.checkoutNotice, "canceled");
  assert.equal(canceled.showSubscribe, true);
});

test("failed payments show the warning next to the plan, and pilot users see their free plan", () => {
  const unpaid = billingSections(view({ subscription: summary({ status: "unpaid" }) }));
  assert.match(unpaid.warning ?? "", /locked/);
  assert.equal(unpaid.showCurrentPlan, true);
  assert.equal(unpaid.showSubscribe, true, "unpaid users may start over with a new plan");
  const pilot = billingSections(view({ comped: true, plans: [] }));
  assert.equal(pilot.showPilotPlan, true);
  assert.equal(pilot.showSubscribe, false);
  assert.equal(pilot.hasAccess, true);
});
