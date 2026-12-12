// Helpers for the OAuth consent page (app/oauth/consent). Client names and
// redirect URIs come from the connector's own, unverified registration, so
// the page shows the full redirect URI and flags the risky kinds.

/** Supabase authorization IDs: opaque, URL-safe and short. */
export function isAuthorizationId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(value);
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type RedirectKind = "https" | "loopback" | "insecure" | "custom" | "invalid";

export interface RedirectInfo {
  kind: RedirectKind;
  /** Host to emphasise, or the scheme for custom schemes. */
  host: string;
  scheme: string;
}

export function describeRedirect(uri: string): RedirectInfo {
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return { kind: "invalid", host: "", scheme: "" };
  }
  const scheme = url.protocol.replace(/:$/, "");
  if (scheme === "https") return { kind: "https", host: url.host, scheme };
  if (scheme === "http") return { kind: LOOPBACK.has(url.hostname) ? "loopback" : "insecure", host: url.host, scheme };
  if (/^(javascript|data|vbscript|file|blob)$/i.test(scheme)) return { kind: "invalid", host: "", scheme };
  return { kind: "custom", host: url.host, scheme };
}

/** Where to send the browser after a decision: any URL Supabase returns, except script-like schemes. */
export function safeClientRedirect(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  return describeRedirect(value).kind === "invalid" ? null : value;
}

/** What a connected assistant can do, as shown on the consent screen. */
export const CONSENT_ABILITIES = [
  "Search the Library and read breakdowns",
  "See your saved items, collections and projects",
  "Save items, create projects and briefs, and save drafts to projects",
] as const;

export const CONSENT_LIMITS = "It can't delete anything or see your collections' share links.";
