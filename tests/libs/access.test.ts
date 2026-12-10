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

test("gives a reason for everyone without access", () => {
  assert.deepEqual(getWorkspaceAccess(null), { allowed: false, reason: "signed_out" });
  assert.deepEqual(getWorkspaceAccess({ email: "someone@example.com" }), { allowed: false, reason: "pending" });
  assert.deepEqual(getWorkspaceAccess({ email: null }), { allowed: false, reason: "pending" });
});

test("lets in pilot users and admins", () => {
  assert.deepEqual(getWorkspaceAccess({ email: "pilot@example.com" }), { allowed: true });
  assert.deepEqual(getWorkspaceAccess({ email: "admin@example.com" }), { allowed: true });
});

test("has a message for every reason", () => {
  for (const reason of ["signed_out", "pending", "subscription_required"] as const) assert.ok(ACCESS_MESSAGES[reason]);
});
