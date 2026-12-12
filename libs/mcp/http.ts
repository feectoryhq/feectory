// The /mcp endpoint, independent of Next.js so it can be tested with plain
// Requests. In order: method and origin checks, bearer token (local JWKS),
// per-IP limit for requests without a valid token, workspace access, then for
// tool calls the per-user burst limit and one database round trip that checks
// the OAuth session is still live and takes the daily quota.

import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { JWTVerifyGetKey } from "jose";
import { ACCESS_MESSAGES, type WorkspaceAccess } from "@/libs/access";
import type { Catalog, CatalogProvider } from "@/libs/catalog/types";
import { routes } from "@/libs/dashboard/routes";
import { challengeHeader, bearerToken, verifyAccessToken, type McpClaims, type TokenFailure } from "./auth";
import { indexCatalog, type CatalogIndex } from "./catalog-queries";
import type { McpConfig } from "./config";
import { ToolError, inHuman, toolErrorResult } from "./errors";
import { classesForCall, type BurstLimiter, type LimitsConfig, type QuotaClass } from "./limits";
import { buildServer } from "./server";
import type { UserStore } from "./store";
import type { ToolContext, ToolDef } from "./tools/types";

export interface McpDeps {
  config: McpConfig;
  limits: LimitsConfig;
  burst: BurstLimiter;
  jwks: JWTVerifyGetKey;
  /** Require the MCP resource in `aud` (the access token hook is set up). */
  requireAudience: boolean;
  /** Browser origins allowed besides the site's own. */
  allowedOrigins: readonly string[];
  tools: readonly ToolDef[];
  /** Workspace access for the token's user (pilot lists, or a working plan with billing on). */
  access(user: { id: string; email: string | null }): Promise<WorkspaceAccess>;
  storeFor(userId: string): UserStore;
  provider: CatalogProvider;
  loadCatalog(): Promise<Catalog>;
}

/** Largest JSON-RPC body accepted. Tool inputs are far smaller. */
export const MAX_BODY_BYTES = 256 * 1024;

const ALLOW_HEADERS = "authorization, content-type, mcp-protocol-version, mcp-method, mcp-name, last-event-id";
const EXPOSE_HEADERS = "www-authenticate, mcp-protocol-version";

const CLASS_LABELS: Record<QuotaClass, string> = {
  read: "searches and lists",
  detail: "item details",
  media: "video links",
  write: "saves",
};

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
}

function jsonRpcError(status: number, code: number, message: string, headers?: Record<string, string>): Response {
  return json(status, { jsonrpc: "2.0", error: { code, message }, id: null }, headers);
}

/** CORS headers for an allowed browser origin; none for server-to-server calls. */
export function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": ALLOW_HEADERS,
    "access-control-expose-headers": EXPOSE_HEADERS,
    "access-control-max-age": "600",
    vary: "Origin",
  };
}

/** Requests without Origin (servers, CLIs) pass; browser origins must be the site's own or listed. */
export function originAllowed(origin: string | null, siteUrl: string, allowed: readonly string[]): boolean {
  if (!origin) return true;
  return origin === siteUrl || allowed.includes(origin);
}

export function parseAllowedOrigins(value: string | undefined): string[] {
  return (value || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean)
    .flatMap((v) => {
      try {
        const url = new URL(v);
        return url.protocol === "https:" || url.protocol === "http:" ? [url.origin] : [];
      } catch {
        return [];
      }
    });
}

export function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
}

function unauthorized(config: McpConfig, reason: TokenFailure | "revoked", cors: Record<string, string>): Response {
  const error = reason === "missing" ? "unauthorized" : "invalid_token";
  return json(401, { error }, { ...cors, "www-authenticate": challengeHeader(config.resourceMetadataUrl, reason) });
}

export function rateLimitedResult(cls: QuotaClass, kind: "burst" | "daily", limit: number, resetsAt: Date, now = new Date()): CallToolResult {
  const message =
    kind === "burst"
      ? `Too many ${CLASS_LABELS[cls]} in the last minute. Wait a minute, then try again.`
      : `The person has reached today's limit for ${CLASS_LABELS[cls]} (${limit}). It resets at 00:00 UTC (${inHuman(resetsAt, now)}).`;
  return toolErrorResult("rate_limited", message, { class: cls, resetsAt: resetsAt.toISOString() });
}

interface RpcMessage {
  method?: unknown;
  params?: { name?: unknown; arguments?: unknown };
}

async function readBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return { ok: false, response: jsonRpcError(413, -32600, "Request body too large") };
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return { ok: false, response: jsonRpcError(413, -32600, "Request body too large") };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: jsonRpcError(400, -32700, "Parse error: invalid JSON") };
  }
}

/** The per-request tool context, with the catalog and client name loaded on first use. */
export function toolContext(claims: McpClaims, deps: McpDeps, store: UserStore): ToolContext {
  let catalog: Promise<CatalogIndex> | null = null;
  let clientName: Promise<string | null> | null = null;
  return {
    userId: claims.userId,
    clientId: claims.clientId,
    clientName: () => (clientName ??= store.clientName(claims.clientId).catch(() => null)),
    catalog: () =>
      (catalog ??= deps.loadCatalog().then(indexCatalog, (error) => {
        console.error(`MCP catalog (${deps.provider.name}) unavailable`, error instanceof Error ? error.message : error);
        throw new ToolError("catalog_unavailable", "The Library is unavailable right now. Try again in a minute.");
      })),
    provider: deps.provider,
    store,
    siteUrl: deps.config.siteUrl,
  };
}

/** Burst then daily limits for one tool call. Null means go ahead; "revoked" means the session is gone. */
async function gateToolCall(
  claims: McpClaims,
  store: UserStore,
  deps: McpDeps,
  tool: string,
  classes: QuotaClass[]
): Promise<CallToolResult | "revoked" | null> {
  if (!classes.length) return null;
  for (const cls of classes) {
    if (!(await deps.burst.allow(cls, claims.userId))) return rateLimitedResult(cls, "burst", deps.limits.perMinute[cls], new Date(Date.now() + 60_000));
  }
  let result;
  try {
    result = await store.beginCall({
      sessionId: claims.sessionId,
      clientId: claims.clientId,
      tool,
      classes,
      dailyLimits: classes.map((c) => deps.limits.perDay[c]),
    });
  } catch (error) {
    console.error("MCP quota check failed", error instanceof Error ? error.message : error);
    return toolErrorResult("unavailable", "Feectory couldn't check usage limits right now. Nothing was changed; try again in a minute.");
  }
  if (!result.sessionActive) return "revoked";
  if (!result.allowed && result.deniedClass) return rateLimitedResult(result.deniedClass, "daily", deps.limits.perDay[result.deniedClass], result.resetsAt);
  return null;
}

export async function handleMcpRequest(req: Request, deps: McpDeps): Promise<Response> {
  const origin = req.headers.get("origin");
  const allowed = originAllowed(origin, deps.config.siteUrl, deps.allowedOrigins);
  const cors = allowed ? corsHeaders(origin) : {};

  if (req.method === "OPTIONS") return new Response(null, { status: allowed ? 204 : 403, headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" }, { ...cors, allow: "POST, OPTIONS" });
  if (!allowed) return json(403, { error: "forbidden_origin" });

  const token = await verifyAccessToken(bearerToken(req.headers.get("authorization")), {
    issuer: deps.config.issuer,
    resource: deps.config.resource,
    jwks: deps.jwks,
    requireAudience: deps.requireAudience,
  });
  if (!token.ok) {
    // Only requests without a valid token are limited per IP: assistants' backends share IPs across many users.
    if (!(await deps.burst.allow("ip", clientIp(req)))) {
      return json(429, { error: "rate_limited" }, { ...cors, "retry-after": "60" });
    }
    return unauthorized(deps.config, token.reason, cors);
  }
  const { claims } = token;

  let access: WorkspaceAccess;
  try {
    access = await deps.access({ id: claims.userId, email: claims.email });
  } catch (error) {
    // Couldn't read the plan: fail closed, but don't tell a paying user they need one.
    console.error("MCP access check failed", error instanceof Error ? error.message : error);
    return json(503, { error: "temporarily_unavailable", message: "Feectory couldn't check your plan right now. Try again in a minute." }, { ...cors, "retry-after": "30" });
  }
  if (!access.allowed) {
    const billing = access.reason === "subscription_required" ? { billingUrl: `${deps.config.siteUrl}${routes.billing}` } : {};
    const message = access.reason === "subscription_required" ? `${ACCESS_MESSAGES[access.reason]} Subscribe or update your payment at ${billing.billingUrl}.` : ACCESS_MESSAGES[access.reason];
    return json(403, { error: "access_denied", reason: access.reason, message, ...billing }, cors);
  }

  const parsed = await readBody(req);
  if (!parsed.ok) return withHeaders(parsed.response, cors);
  const body = parsed.body;
  if (Array.isArray(body)) return jsonRpcError(400, -32600, "Batch requests are not supported", cors);

  const store = deps.storeFor(claims.userId);
  let denied: CallToolResult | null = null;
  const message = (body && typeof body === "object" ? body : {}) as RpcMessage;
  if (message.method === "tools/call" && typeof message.params?.name === "string") {
    const tool = message.params.name;
    const gate = await gateToolCall(claims, store, deps, tool, classesForCall(tool, message.params.arguments));
    if (gate === "revoked") return unauthorized(deps.config, "revoked", cors);
    denied = gate;
    console.info("mcp call", JSON.stringify({ user_id: claims.userId, client_id: claims.clientId, tool, status: denied ? "denied" : "ok" }));
  }

  const server = buildServer(deps.tools, toolContext(claims, deps, store), { denied });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req, {
      parsedBody: body,
      authInfo: { token: "", clientId: claims.clientId, scopes: [], extra: { userId: claims.userId } },
    });
    return withHeaders(response, cors);
  } catch (error) {
    console.error("MCP request failed", error instanceof Error ? error.message : error);
    return jsonRpcError(500, -32603, "Internal error", cors);
  } finally {
    await server.close().catch(() => {});
  }
}

function withHeaders(response: Response, headers: Record<string, string>): Response {
  if (!Object.keys(headers).length) return response;
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries(headers)) out.headers.set(k, v);
  return out;
}
