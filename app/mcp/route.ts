import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getWorkspaceAccess } from "@/libs/access";
import { isBillingEnabled } from "@/libs/billing/config";
import { getCatalog, getCatalogProvider } from "@/libs/catalog/server";
import { remoteJwks } from "@/libs/mcp/auth";
import { getMcpConfig } from "@/libs/mcp/config";
import { handleMcpRequest, parseAllowedOrigins } from "@/libs/mcp/http";
import { PlatformBurstLimiter, bindingsFrom, resolveLimits, sharedMemoryLimiter } from "@/libs/mcp/limits";
import { userStoreFor } from "@/libs/mcp/service-role";
import { TOOLS } from "@/libs/mcp/tools";

export const dynamic = "force-dynamic";

// The Workers env (rate limit bindings), or null on Node.
function workersEnv(): Record<string, unknown> | null {
  try {
    return getCloudflareContext().env as unknown as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Remote MCP server (stateless Streamable HTTP). All logic is in libs/mcp/.
async function handle(req: Request): Promise<Response> {
  const result = getMcpConfig();
  if (!result.ok) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  const limits = resolveLimits(process.env);
  const env = workersEnv();
  return handleMcpRequest(req, {
    config: result.config,
    limits,
    burst: new PlatformBurstLimiter(bindingsFrom(env), limits.burstEnabled ? sharedMemoryLimiter(limits.perMinute) : null, env !== null),
    jwks: remoteJwks(result.config.jwksUrl),
    requireAudience: process.env.MCP_REQUIRE_AUDIENCE?.trim().toLowerCase() === "true",
    allowedOrigins: parseAllowedOrigins(process.env.MCP_ALLOWED_ORIGINS),
    tools: TOOLS,
    // OAuth-client tokens can't read subscriptions (RLS), so the plan is read with the service role.
    access: (user) => getWorkspaceAccess({ user, billingEnabled: isBillingEnabled(process.env), loadStatus: () => userStoreFor(user.id).subscriptionStatus() }),
    storeFor: userStoreFor,
    provider: getCatalogProvider(),
    loadCatalog: getCatalog,
  });
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
export const OPTIONS = handle;
