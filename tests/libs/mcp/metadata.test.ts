import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveMcpConfig } from "@/libs/mcp/config";
import { protectedResourceMetadata } from "@/libs/mcp/metadata";

test("describes the /mcp resource and points at Supabase Auth", () => {
  const result = resolveMcpConfig({
    MCP_ENABLED: "true",
    SITE_URL: "https://app.example.com/",
    NEXT_PUBLIC_SUPABASE_URL: "https://ref.supabase.co/",
    SUPABASE_SERVICE_ROLE_KEY: "k",
  });
  assert.ok(result.ok);
  assert.deepEqual(protectedResourceMetadata(result.config), {
    resource: "https://app.example.com/mcp",
    authorization_servers: ["https://ref.supabase.co/auth/v1"],
    bearer_methods_supported: ["header"],
    scopes_supported: ["email"],
    resource_name: "Feectory",
    resource_documentation: "https://app.example.com/dashboard/settings/connections",
  });
});
