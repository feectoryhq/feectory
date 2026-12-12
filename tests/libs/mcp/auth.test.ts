import assert from "node:assert/strict";
import { test } from "node:test";
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload } from "jose";
import { bearerToken, challengeHeader, verifyAccessToken } from "@/libs/mcp/auth";

const ISSUER = "https://ref.supabase.co/auth/v1";
const RESOURCE = "https://app.example.com/mcp";
const SUB = "11111111-1111-1111-1111-111111111111";
const SESSION = "33333333-3333-3333-3333-333333333333";

async function keys(alg: "ES256" | "RS256" = "ES256") {
  const { privateKey, publicKey } = await generateKeyPair(alg, { extractable: true });
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg };
  return { privateKey, jwks: createLocalJWKSet({ keys: [jwk] }), alg };
}

const claims: JWTPayload = { sub: SUB, role: "authenticated", aud: ["authenticated", RESOURCE], client_id: "client-1", session_id: SESSION, email: "a@example.com" };

async function sign(k: Awaited<ReturnType<typeof keys>>, payload: JWTPayload = claims, { exp = "1h", iss = ISSUER } = {}) {
  return new SignJWT(payload).setProtectedHeader({ alg: k.alg, kid: "k1" }).setIssuer(iss).setIssuedAt().setExpirationTime(exp).sign(k.privateKey);
}

const opts = (jwks: ReturnType<typeof createLocalJWKSet>, requireAudience = true) => ({ issuer: ISSUER, resource: RESOURCE, jwks, requireAudience });

test("takes the token only from a Bearer header", () => {
  assert.equal(bearerToken("Bearer abc.def.ghi"), "abc.def.ghi");
  assert.equal(bearerToken("bearer abc"), "abc");
  assert.equal(bearerToken("Basic abc"), null);
  assert.equal(bearerToken("Bearer a b"), null);
  assert.equal(bearerToken(null), null);
});

test("accepts an OAuth client token issued for this server", async () => {
  for (const alg of ["ES256", "RS256"] as const) {
    const k = await keys(alg);
    const result = await verifyAccessToken(await sign(k), opts(k.jwks));
    assert.ok(result.ok, alg);
    if (result.ok) {
      assert.deepEqual(result.claims, { userId: SUB, email: "a@example.com", clientId: "client-1", sessionId: SESSION });
      assert.equal(result.audienceBound, true);
    }
  }
});

test("rejects a browser session token (no client_id)", async () => {
  const k = await keys();
  const { client_id: _drop, ...session } = claims;
  assert.deepEqual(await verifyAccessToken(await sign(k, session), opts(k.jwks)), { ok: false, reason: "not_oauth" });
});

test("rejects missing, expired, foreign-issuer and badly signed tokens", async () => {
  const k = await keys();
  const other = await keys();
  assert.deepEqual(await verifyAccessToken(null, opts(k.jwks)), { ok: false, reason: "missing" });
  assert.deepEqual(await verifyAccessToken(await sign(k, claims, { exp: "-1m" }), opts(k.jwks)), { ok: false, reason: "expired" });
  assert.deepEqual(await verifyAccessToken(await sign(k, claims, { iss: "https://evil.example/auth/v1" }), opts(k.jwks)), { ok: false, reason: "invalid" });
  assert.deepEqual(await verifyAccessToken(await sign(other), opts(k.jwks)), { ok: false, reason: "invalid" });
});

test("rejects HS256 and alg none", async () => {
  const k = await keys();
  const hs = await new SignJWT(claims).setProtectedHeader({ alg: "HS256", kid: "k1" }).setIssuer(ISSUER).setExpirationTime("1h").sign(new TextEncoder().encode("x".repeat(32)));
  assert.deepEqual(await verifyAccessToken(hs, opts(k.jwks)), { ok: false, reason: "invalid" });
  const none = `${Buffer.from(JSON.stringify({ alg: "none" })).toString("base64url")}.${Buffer.from(JSON.stringify({ ...claims, iss: ISSUER, exp: 9999999999 })).toString("base64url")}.`;
  assert.deepEqual(await verifyAccessToken(none, opts(k.jwks)), { ok: false, reason: "invalid" });
});

test("checks the audience, or accepts 'authenticated' until the hook is set up", async () => {
  const k = await keys();
  const plain = await sign(k, { ...claims, aud: "authenticated" });
  assert.deepEqual(await verifyAccessToken(plain, opts(k.jwks, true)), { ok: false, reason: "wrong_audience" });
  const lenient = await verifyAccessToken(plain, opts(k.jwks, false));
  assert.ok(lenient.ok && !lenient.audienceBound);
  const foreign = await sign(k, { ...claims, aud: "https://other.example/mcp" });
  assert.deepEqual(await verifyAccessToken(foreign, opts(k.jwks, false)), { ok: false, reason: "wrong_audience" });
});

test("builds the WWW-Authenticate challenge", () => {
  const url = "https://app.example.com/.well-known/oauth-protected-resource/mcp";
  assert.equal(challengeHeader(url), `Bearer resource_metadata="${url}"`);
  assert.equal(challengeHeader(url, "missing"), `Bearer resource_metadata="${url}"`);
  assert.equal(challengeHeader(url, "revoked"), `Bearer resource_metadata="${url}", error="invalid_token", error_description="The connection was revoked"`);
});
