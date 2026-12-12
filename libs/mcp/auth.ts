// Bearer token checks for /mcp. Tokens are Supabase Auth OAuth 2.1 access
// tokens: JWTs signed with the project's asymmetric keys, carrying the
// `client_id` of the connector they were issued to.

import { createRemoteJWKSet, errors as joseErrors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";

export interface McpClaims {
  userId: string;
  email: string | null;
  clientId: string;
  sessionId: string;
}

export type TokenFailure = "missing" | "invalid" | "expired" | "not_oauth" | "wrong_audience";

export type TokenResult = { ok: true; claims: McpClaims; audienceBound: boolean } | { ok: false; reason: TokenFailure };

export interface VerifyOptions {
  issuer: string;
  resource: string;
  jwks: JWTVerifyGetKey;
  /**
   * When true, `aud` must include the MCP resource (set by the access token
   * hook). Otherwise "authenticated" is accepted too, with a warning, until
   * the hook is in place.
   */
  requireAudience: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The bearer token from an Authorization header, or null. Tokens are taken from no other place. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+([A-Za-z0-9._~+/-]+=*)\s*$/i.exec(header);
  return match ? match[1] : null;
}

const jwksCache = new Map<string, JWTVerifyGetKey>();

/** A cached remote JWKS per URL; it survives between requests within one isolate. */
export function remoteJwks(url: string): JWTVerifyGetKey {
  let jwks = jwksCache.get(url);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(url), { cooldownDuration: 30_000, cacheMaxAge: 10 * 60_000 });
    jwksCache.set(url, jwks);
  }
  return jwks;
}

let warnedAudience = false;

export async function verifyAccessToken(token: string | null, opts: VerifyOptions): Promise<TokenResult> {
  if (!token) return { ok: false, reason: "missing" };
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, opts.jwks, {
      issuer: opts.issuer,
      algorithms: ["ES256", "RS256"],
      requiredClaims: ["sub", "exp"],
    }));
  } catch (error) {
    if (error instanceof joseErrors.JWTExpired) return { ok: false, reason: "expired" };
    return { ok: false, reason: "invalid" };
  }

  const clientId = typeof payload.client_id === "string" ? payload.client_id.trim() : "";
  const sessionId = typeof payload.session_id === "string" ? payload.session_id : "";
  // Plain browser session tokens have no client_id: they are not MCP credentials.
  if (!clientId || !UUID.test(sessionId) || !UUID.test(String(payload.sub)) || payload.role !== "authenticated") {
    return { ok: false, reason: "not_oauth" };
  }

  const aud = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
  const audienceBound = aud.includes(opts.resource);
  if (!audienceBound) {
    if (opts.requireAudience || !aud.includes("authenticated")) return { ok: false, reason: "wrong_audience" };
    if (!warnedAudience) {
      warnedAudience = true;
      console.warn("MCP token has no MCP audience; set public.mcp_settings.resource_url and enable the access token hook, then MCP_REQUIRE_AUDIENCE=true.");
    }
  }

  return {
    ok: true,
    audienceBound,
    claims: {
      userId: String(payload.sub),
      email: typeof payload.email === "string" ? payload.email : null,
      clientId,
      sessionId,
    },
  };
}

/** WWW-Authenticate for a 401 (RFC 6750 + RFC 9728). */
export function challengeHeader(resourceMetadataUrl: string, reason?: TokenFailure | "revoked"): string {
  const parts = [`Bearer resource_metadata="${resourceMetadataUrl}"`];
  if (reason && reason !== "missing") {
    parts.push(`error="invalid_token"`);
    const description = {
      invalid: "The access token is invalid",
      expired: "The access token expired",
      not_oauth: "This token was not issued to an OAuth client",
      wrong_audience: "The access token was not issued for this server",
      revoked: "The connection was revoked",
    }[reason];
    if (description) parts.push(`error_description="${description}"`);
  }
  return parts.join(", ");
}
