// Whether the MCP server is set up on this deployment, and its public URLs.
// Fails closed: unlike libs/seo.ts, there is no fallback to feectory.com, so a
// self-hosted copy never advertises someone else's server as its resource.

export interface McpEnv {
  MCP_ENABLED?: string;
  SITE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  /** Only whether it is set is checked here; libs/mcp/service-role.ts uses it. */
  SUPABASE_SERVICE_ROLE_KEY?: string;
  NODE_ENV?: string;
}

export interface McpConfig {
  /** The site's origin, e.g. https://feectory.com. */
  siteUrl: string;
  /** Canonical MCP resource URL: `${siteUrl}/mcp`. */
  resource: string;
  /** Protected resource metadata URL for the resource (path-inserted, RFC 9728). */
  resourceMetadataUrl: string;
  /** Supabase Auth issuer, the authorization server. */
  issuer: string;
  /** Supabase Auth JWKS URL. */
  jwksUrl: string;
}

export type McpConfigResult = { ok: true; config: McpConfig } | { ok: false; missing: string[] };

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function parseOrigin(value: string | undefined, allowLocalHttp: boolean): string | null {
  if (!value?.trim()) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  const local = LOCAL_HOSTS.has(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local && allowLocalHttp)) return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  return url.origin;
}

export function resolveMcpConfig(env: McpEnv): McpConfigResult {
  const missing: string[] = [];
  if (env.MCP_ENABLED?.trim().toLowerCase() !== "true") missing.push("MCP_ENABLED=true");
  const dev = env.NODE_ENV === "development" || env.NODE_ENV === "test";
  const siteUrl = parseOrigin(env.SITE_URL, dev);
  if (!siteUrl) missing.push("SITE_URL (an https origin with no path)");
  // Supabase may run on http locally (supabase start).
  const supabase = parseOrigin(env.NEXT_PUBLIC_SUPABASE_URL, dev);
  if (!supabase) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!env.SUPABASE_SERVICE_ROLE_KEY?.trim()) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length || !siteUrl || !supabase) return { ok: false, missing };

  const issuer = `${supabase}/auth/v1`;
  return {
    ok: true,
    config: {
      siteUrl,
      resource: `${siteUrl}/mcp`,
      resourceMetadataUrl: `${siteUrl}/.well-known/oauth-protected-resource/mcp`,
      issuer,
      jwksUrl: `${issuer}/.well-known/jwks.json`,
    },
  };
}

/** The config for this process, from its environment. */
export function getMcpConfig(): McpConfigResult {
  return resolveMcpConfig({
    MCP_ENABLED: process.env.MCP_ENABLED,
    SITE_URL: process.env.SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    NODE_ENV: process.env.NODE_ENV,
  });
}
