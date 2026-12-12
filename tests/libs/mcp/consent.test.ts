import assert from "node:assert/strict";
import { test } from "node:test";
import { describeRedirect, isAuthorizationId, safeClientRedirect } from "@/libs/mcp/consent";

test("accepts opaque authorization IDs only", () => {
  assert.equal(isAuthorizationId("3f1c2d4e-1111-4222-8333-444455556666"), true);
  assert.equal(isAuthorizationId("abcDEF_123-xyz"), true);
  for (const v of [null, undefined, "", "short", "has space here", "a/b/c/d/e/f", "x".repeat(200)]) assert.equal(isAuthorizationId(v), false, String(v));
});

test("classifies redirect URIs for the consent warnings", () => {
  assert.deepEqual(describeRedirect("https://claude.ai/api/mcp/auth_callback"), { kind: "https", host: "claude.ai", scheme: "https" });
  assert.equal(describeRedirect("http://127.0.0.1:33418/callback").kind, "loopback");
  assert.equal(describeRedirect("http://localhost:8080/cb").kind, "loopback");
  assert.equal(describeRedirect("http://[::1]:8080/cb").kind, "loopback");
  assert.equal(describeRedirect("http://evil.example/cb").kind, "insecure");
  assert.deepEqual(describeRedirect("vscode://anthropic.claude/cb"), { kind: "custom", host: "anthropic.claude", scheme: "vscode" });
  assert.equal(describeRedirect("javascript:alert(1)").kind, "invalid");
  assert.equal(describeRedirect("not a url").kind, "invalid");
});

test("never sends the browser to a script URL", () => {
  assert.equal(safeClientRedirect("https://chatgpt.com/cb?code=x"), "https://chatgpt.com/cb?code=x");
  assert.equal(safeClientRedirect("cursor://cb?code=x"), "cursor://cb?code=x");
  assert.equal(safeClientRedirect("javascript:alert(1)"), null);
  assert.equal(safeClientRedirect("data:text/html,x"), null);
  assert.equal(safeClientRedirect(undefined), null);
});
