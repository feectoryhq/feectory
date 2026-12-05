import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { hasPilotAccess, isAdmin } from "@/libs/pilot-access";

const saved = { pilot: process.env.PILOT_EMAILS, admin: process.env.ADMIN_EMAILS };

function restore(name: "PILOT_EMAILS" | "ADMIN_EMAILS", value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

beforeEach(() => {
  process.env.PILOT_EMAILS = "pilot@example.com, second@example.com;third@example.com";
  process.env.ADMIN_EMAILS = "admin@example.com";
});

afterEach(() => {
  restore("PILOT_EMAILS", saved.pilot);
  restore("ADMIN_EMAILS", saved.admin);
});

test("lets in invited pilot users and admins", () => {
  assert.equal(hasPilotAccess({ email: "pilot@example.com" }), true);
  assert.equal(hasPilotAccess({ email: "third@example.com" }), true);
  assert.equal(hasPilotAccess({ email: "admin@example.com" }), true);
});

test("matches emails regardless of case", () => {
  assert.equal(hasPilotAccess({ email: "Pilot@Example.COM" }), true);
});

test("keeps out anyone not on either list", () => {
  assert.equal(hasPilotAccess({ email: "stranger@example.com" }), false);
  assert.equal(hasPilotAccess({ email: "pilot@example.com.evil.test" }), false);
});

test("keeps out a missing user or a user without an email", () => {
  assert.equal(hasPilotAccess(null), false);
  assert.equal(hasPilotAccess(undefined), false);
  assert.equal(hasPilotAccess({ email: null }), false);
  assert.equal(hasPilotAccess({}), false);
});

test("lets nobody in when no lists are configured", () => {
  delete process.env.PILOT_EMAILS;
  delete process.env.ADMIN_EMAILS;
  assert.equal(hasPilotAccess({ email: "pilot@example.com" }), false);
});

test("only ADMIN_EMAILS are admins, ignoring case", () => {
  assert.equal(isAdmin({ email: "Admin@Example.com" }), true);
  assert.equal(isAdmin({ email: "pilot@example.com" }), false);
  assert.equal(isAdmin({ email: null }), false);
  assert.equal(isAdmin(null), false);
});
