import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { SUBSCRIPTION_STATUSES, canUseWorkspace, isBillingPage, isEntitledStatus, needsPaymentFix, workspaceRedirect } from "@/libs/billing/access";

const saved = { pilot: process.env.PILOT_EMAILS, admin: process.env.ADMIN_EMAILS };

beforeEach(() => {
  process.env.PILOT_EMAILS = "pilot@example.com";
  process.env.ADMIN_EMAILS = "admin@example.com";
});

afterEach(() => {
  for (const [name, value] of [
    ["PILOT_EMAILS", saved.pilot],
    ["ADMIN_EMAILS", saved.admin],
  ] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const customer = { email: "customer@example.com" };
const pilot = { email: "pilot@example.com" };
const admin = { email: "Admin@Example.com" };

/** A loadStatus that records whether it was called. */
function status(value: string | null) {
  const calls = { count: 0 };
  return {
    calls,
    load: async () => {
      calls.count += 1;
      return value;
    },
  };
}

test("trialing, active and past_due unlock the workspace; other statuses don't", () => {
  const entitled = SUBSCRIPTION_STATUSES.filter(isEntitledStatus);
  assert.deepEqual(entitled, ["trialing", "active", "past_due"]);
  assert.equal(isEntitledStatus(null), false);
  assert.equal(isEntitledStatus(undefined), false);
  assert.equal(isEntitledStatus("something_new"), false);
});

test("past_due and unpaid need a payment fix", () => {
  assert.deepEqual(SUBSCRIPTION_STATUSES.filter(needsPaymentFix), ["past_due", "unpaid"]);
  assert.equal(needsPaymentFix(null), false);
});

test("billing off: pilot users and admins keep access without a subscription lookup", async () => {
  for (const user of [pilot, admin]) {
    const s = status(null);
    assert.equal(await canUseWorkspace({ user, billingEnabled: false, loadStatus: s.load }), true);
    assert.equal(s.calls.count, 0);
  }
});

test("billing off: access is exactly the pilot list, and subscriptions are never read", async () => {
  const s = status("active");
  assert.equal(await canUseWorkspace({ user: customer, billingEnabled: false, loadStatus: s.load }), false);
  assert.equal(s.calls.count, 0);
  assert.equal(await workspaceRedirect("/dashboard", { user: customer, billingEnabled: false, loadStatus: s.load }), "/access-pending");
  assert.equal(await workspaceRedirect("/dashboard", { user: pilot, billingEnabled: false, loadStatus: s.load }), null);
});

test("billing on: pilot users and admins still have access without paying", async () => {
  const s = status(null);
  assert.equal(await canUseWorkspace({ user: pilot, billingEnabled: true, loadStatus: s.load }), true);
  assert.equal(await canUseWorkspace({ user: admin, billingEnabled: true, loadStatus: s.load }), true);
  assert.equal(s.calls.count, 0);
});

test("billing on: customers need a working subscription", async () => {
  for (const value of ["active", "trialing", "past_due"]) {
    assert.equal(await canUseWorkspace({ user: customer, billingEnabled: true, loadStatus: status(value).load }), true, value);
  }
  for (const value of ["unpaid", "canceled", "incomplete", "incomplete_expired", "paused", null]) {
    assert.equal(await canUseWorkspace({ user: customer, billingEnabled: true, loadStatus: status(value).load }), false, String(value));
  }
});

test("signed-out visitors never have access and go to sign-in", async () => {
  const s = status("active");
  assert.equal(await canUseWorkspace({ user: null, billingEnabled: true, loadStatus: s.load }), false);
  assert.equal(await workspaceRedirect("/dashboard/apps", { user: null, billingEnabled: true, loadStatus: s.load }), "/signin");
  assert.equal(await workspaceRedirect("/dashboard/settings", { user: null, billingEnabled: false, loadStatus: s.load }), "/signin");
  assert.equal(s.calls.count, 0);
});

test("billing on: users without a plan can only reach the billing page", async () => {
  const input = { user: customer, billingEnabled: true, loadStatus: status("unpaid").load };
  assert.equal(await workspaceRedirect("/dashboard", input), "/dashboard/settings");
  assert.equal(await workspaceRedirect("/dashboard/library/abc", input), "/dashboard/settings");
  assert.equal(await workspaceRedirect("/dashboard/settings/profile", input), "/dashboard/settings");
  assert.equal(await workspaceRedirect("/dashboard/settings", input), null);
  assert.equal(await workspaceRedirect("/dashboard/settings/", input), null);
});

test("billing on: subscribers pass through", async () => {
  assert.equal(await workspaceRedirect("/dashboard/projects", { user: customer, billingEnabled: true, loadStatus: status("past_due").load }), null);
});

test("only the exact billing page counts as the billing page", () => {
  assert.equal(isBillingPage("/dashboard/settings"), true);
  assert.equal(isBillingPage("/dashboard/settings/connections"), false);
  assert.equal(isBillingPage("/dashboard/settingsx"), false);
});
