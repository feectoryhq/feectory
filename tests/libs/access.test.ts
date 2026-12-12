import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ACCESS_MESSAGES, getWorkspaceAccess } from "@/libs/access";

const saved = { pilot: process.env.PILOT_EMAILS, admin: process.env.ADMIN_EMAILS };

beforeEach(() => {
  process.env.PILOT_EMAILS = "pilot@example.com";
  process.env.ADMIN_EMAILS = "admin@example.com";
});

afterEach(() => {
  for (const [name, value] of [["PILOT_EMAILS", saved.pilot], ["ADMIN_EMAILS", saved.admin]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const customer = { email: "someone@example.com" };

/** A status loader that records whether it was asked. */
function status(value: string | null) {
  const loader = async () => {
    loader.calls += 1;
    return value;
  };
  loader.calls = 0;
  return loader;
}

test("signed-out visitors have no access", async () => {
  assert.deepEqual(await getWorkspaceAccess({ user: null, billingEnabled: true, loadStatus: status("active") }), { allowed: false, reason: "signed_out" });
});

test("pilot users and admins get in without a plan, and their plan is never read", async () => {
  for (const email of ["pilot@example.com", "admin@example.com"]) {
    for (const billingEnabled of [true, false]) {
      const loadStatus = status(null);
      assert.deepEqual(await getWorkspaceAccess({ user: { email }, billingEnabled, loadStatus }), { allowed: true });
      assert.equal(loadStatus.calls, 0);
    }
  }
});

test("with billing off, everyone else is pending, as before", async () => {
  const loadStatus = status("active");
  assert.deepEqual(await getWorkspaceAccess({ user: customer, billingEnabled: false, loadStatus }), { allowed: false, reason: "pending" });
  assert.equal(loadStatus.calls, 0, "subscriptions aren't read while billing is off");
});

test("with billing on, trialing, active and past_due plans have access", async () => {
  for (const s of ["trialing", "active", "past_due"]) {
    assert.deepEqual(await getWorkspaceAccess({ user: customer, billingEnabled: true, loadStatus: status(s) }), { allowed: true }, s);
  }
});

test("with billing on, other statuses or no plan need a subscription", async () => {
  for (const s of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused", "something_new", null]) {
    assert.deepEqual(await getWorkspaceAccess({ user: customer, billingEnabled: true, loadStatus: status(s) }), { allowed: false, reason: "subscription_required" }, String(s));
  }
});

test("has a message for every reason", () => {
  for (const reason of ["signed_out", "pending", "subscription_required"] as const) assert.ok(ACCESS_MESSAGES[reason]);
});
