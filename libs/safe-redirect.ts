// Where sign-in may send someone afterwards (`?next=`). The value comes from
// the URL, so anyone can set it: only same-origin paths under a few prefixes
// are kept, and everything else falls back to the default.

import config from "@/config";

const ALLOWED_PREFIXES = ["/oauth/consent", "/dashboard"];
const BASE = "https://next.invalid";

/** A safe path (with query) to redirect to after sign-in, or the default. */
export function safeNextPath(value: string | null | undefined, fallback: string = config.auth.callbackUrl): string {
  if (!value || value.length > 2048) return fallback;
  // Backslashes and protocol-relative starts can turn into another host in some browsers.
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  const allowed = ALLOWED_PREFIXES.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
  if (!allowed) return fallback;
  return `${url.pathname}${url.search}`;
}

/** `/signin?next=…` for a path, encoded as one value. */
export function signInPath(next: string): string {
  return `${config.auth.loginUrl}?next=${encodeURIComponent(next)}`;
}
