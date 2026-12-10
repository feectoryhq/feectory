import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveMcpConfig, type McpEnv } from "@/libs/mcp/config";

const good: McpEnv = {
  MCP_ENABLED: "true",
  SITE_URL: "https://app.example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://ref.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  NODE_ENV: "production",
};

test("builds the resource, metadata and issuer URLs from an explicit https origin", () => {
  const result = resolveMcpConfig({ ...good, SITE_URL: "https://app.example.com/" });
  assert.ok(result.ok);
  assert.deepEqual(result.config, {
    siteUrl: "https://app.example.com",
    resource: "https://app.example.com/mcp",
    resourceMetadataUrl: "https://app.example.com/.well-known/oauth-protected-resource/mcp",
    issuer: "https://ref.supabase.co/auth/v1",
    jwksUrl: "https://ref.supabase.co/auth/v1/.well-known/jwks.json",
  });
});

test("stays off unless MCP_ENABLED is true", () => {
  for (const MCP_ENABLED of [undefined, "", "false", "1", "yes"]) {
    const result = resolveMcpConfig({ ...good, MCP_ENABLED });
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.missing.includes("MCP_ENABLED=true"));
  }
  assert.equal(resolveMcpConfig({ ...good, MCP_ENABLED: " TRUE " }).ok, true);
});

test("never falls back to a default site URL", () => {
  const result = resolveMcpConfig({ ...good, SITE_URL: undefined });
  assert.equal(result.ok, false);
  if (!result.ok) assert.ok(result.missing.some((m) => m.startsWith("SITE_URL")));
});

test("rejects site URLs that aren't a bare https origin", () => {
  for (const SITE_URL of ["app.example.com", "ftp://app.example.com", "http://app.example.com", "https://app.example.com/app", "https://app.example.com?x=1", "https://user:pw@app.example.com", "https://app.example.com/#x"]) {
    assert.equal(resolveMcpConfig({ ...good, SITE_URL }).ok, false, SITE_URL);
  }
});

test("allows http only for local hosts in development", () => {
  for (const SITE_URL of ["http://localhost:3000", "http://127.0.0.1:3000", "http://[::1]:3000"]) {
    assert.equal(resolveMcpConfig({ ...good, NODE_ENV: "development", SITE_URL }).ok, true, SITE_URL);
    assert.equal(resolveMcpConfig({ ...good, NODE_ENV: "production", SITE_URL }).ok, false, SITE_URL);
  }
  assert.equal(resolveMcpConfig({ ...good, NODE_ENV: "development", SITE_URL: "http://example.com" }).ok, false);
});

test("needs the Supabase URL and the service role key", () => {
  const result = resolveMcpConfig({ ...good, NEXT_PUBLIC_SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: " " });
  assert.equal(result.ok, false);
  if (!result.ok) assert.deepEqual(result.missing, ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
});
