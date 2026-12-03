import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWaitlistEmail } from "@/libs/waitlist";

test("accepts a normal address and normalises it", () => {
  assert.equal(parseWaitlistEmail({ email: "  Founder@MyApp.io " }), "founder@myapp.io");
});

test("rejects bodies without a string email", () => {
  for (const body of [null, undefined, "a@b.co", 42, {}, { email: 42 }, { email: ["a@b.co"] }, { email: { $ne: "" } }]) {
    assert.equal(parseWaitlistEmail(body), null);
  }
});

test("rejects strings that aren't email addresses", () => {
  for (const email of ["", "   ", "no-at-sign", "a@b", "two@@b.co", "spa ce@b.co", "a@b.co\n<script>"]) {
    assert.equal(parseWaitlistEmail({ email }), null, email);
  }
});

test("rejects addresses longer than 320 characters", () => {
  assert.equal(parseWaitlistEmail({ email: `${"a".repeat(320)}@b.co` }), null);
});
