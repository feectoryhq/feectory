import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath, signInPath } from "@/libs/safe-redirect";

test("keeps consent and dashboard paths with their query", () => {
  assert.equal(safeNextPath("/oauth/consent?authorization_id=abc"), "/oauth/consent?authorization_id=abc");
  assert.equal(safeNextPath("/dashboard/projects/1"), "/dashboard/projects/1");
  assert.equal(safeNextPath("/dashboard"), "/dashboard");
});

test("falls back for anything else", () => {
  for (const value of [
    null,
    "",
    "https://evil.example/oauth/consent",
    "//evil.example/dashboard",
    "/\\evil.example/dashboard",
    "\\\\evil.example",
    "/oauth/consentX",
    "/dashboardfoo",
    "/admin",
    "javascript:alert(1)",
    "/%2F%2Fevil.example",
    `/dashboard/${"x".repeat(3000)}`,
  ]) {
    assert.equal(safeNextPath(value), "/dashboard", String(value));
  }
  assert.equal(safeNextPath("/elsewhere", "/home"), "/home");
});

test("normalises dot segments before checking the prefix", () => {
  assert.equal(safeNextPath("/dashboard/../admin"), "/dashboard");
});

test("encodes next as one value", () => {
  assert.equal(signInPath("/oauth/consent?authorization_id=a&b=c"), "/signin?next=%2Foauth%2Fconsent%3Fauthorization_id%3Da%26b%3Dc");
});
