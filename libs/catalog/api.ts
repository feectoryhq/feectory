// The catalog served by Feectory's private Data API (feectoryhq/feectory-data).
// Used by the hosted version; self-hosted copies use the demo catalog or their own provider.
// The API key is sent from the server only: this module is imported by server.ts, never by components.

import type { MediaVariant } from "@/types/dashboard";
import { sanitizeMedia } from "./media";
import type { Catalog, CatalogProvider, SignedMedia } from "./types";

/** The wire format version this app understands. */
export const CATALOG_API_VERSION = 1;

const TIMEOUT_MS = 10_000;

export interface ApiCatalogOptions {
  /** The Data API's origin, e.g. https://data.example.com. */
  baseUrl: string;
  apiKey: string;
  /** Seconds the app reuses a fetched catalog before asking again. */
  revalidateSeconds?: number;
  fetchImpl?: typeof fetch;
}

type FetchInit = RequestInit & { next?: { revalidate?: number; tags?: string[] } };

/** Accepts https URLs, and http only for this machine (local development). */
export function parseApiBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`CATALOG_API_URL isn't a valid URL: "${value}"`);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "[::1]";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new Error("CATALOG_API_URL must use https (http is only allowed for localhost)");
  }
  if (url.username || url.password) throw new Error("CATALOG_API_URL must not contain credentials");
  return new URL(url.origin);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Checks the response's shape and drops media the app can't show safely. */
export function parseCatalogResponse(body: unknown): Catalog {
  if (!isObject(body)) throw new Error("Catalog API returned something other than an object");
  if (body.version !== CATALOG_API_VERSION) {
    throw new Error(`Catalog API version ${String(body.version)} isn't supported (expected ${CATALOG_API_VERSION})`);
  }
  for (const key of ["apps", "appGroups", "items", "slideshows", "hooks"] as const) {
    if (!Array.isArray(body[key])) throw new Error(`Catalog API response is missing "${key}"`);
  }
  for (const key of ["appNotes", "itemNotes"] as const) {
    if (!isObject(body[key])) throw new Error(`Catalog API response is missing "${key}"`);
  }

  const items = (body.items as unknown[]).filter(isObject).filter((i) => typeof i.id === "string" && typeof i.appSlug === "string");
  return {
    apps: (body.apps as unknown[]).filter(isObject).filter((a) => typeof a.slug === "string") as unknown as Catalog["apps"],
    appGroups: (body.appGroups as unknown[]).filter((g): g is string => typeof g === "string"),
    items: items.map((raw) => {
      const { media, ...rest } = raw;
      const safe = sanitizeMedia(media);
      return (safe ? { ...rest, media: safe } : rest) as unknown as Catalog["items"][number];
    }),
    slideshows: (body.slideshows as unknown[]).filter(isObject).filter((s) => typeof s.id === "string") as unknown as Catalog["slideshows"],
    hooks: (body.hooks as unknown[]).filter(isObject).filter((h) => typeof h.id === "string") as unknown as Catalog["hooks"],
    appNotes: body.appNotes as Catalog["appNotes"],
    itemNotes: body.itemNotes as Catalog["itemNotes"],
  };
}

export function createApiCatalogProvider({ baseUrl, apiKey, revalidateSeconds = 60, fetchImpl = fetch }: ApiCatalogOptions): CatalogProvider {
  const origin = parseApiBaseUrl(baseUrl);
  if (!apiKey) throw new Error("CATALOG_API_KEY is required for the api catalog");
  const headers = { authorization: `Bearer ${apiKey}`, accept: "application/json" };

  async function request(path: string, init: FetchInit): Promise<Response> {
    const url = new URL(path, origin);
    try {
      return await fetchImpl(url, { ...init, headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      // Never include the request headers: they carry the key.
      throw new Error(`Catalog API request to ${url.pathname} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return {
    name: "api",

    async getCatalog() {
      const res = await request("/v1/catalog", { next: { revalidate: revalidateSeconds, tags: ["catalog"] } });
      if (!res.ok) throw new Error(`Catalog API returned ${res.status} for /v1/catalog`);
      return parseCatalogResponse(await res.json());
    },

    async getMediaUrl(itemId: string, variant: MediaVariant): Promise<SignedMedia | null> {
      const res = await request(`/v1/media/${encodeURIComponent(itemId)}/${variant}`, { cache: "no-store" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Catalog API returned ${res.status} for media`);
      const body: unknown = await res.json();
      if (!isObject(body) || typeof body.url !== "string" || typeof body.expiresAt !== "string") {
        throw new Error("Catalog API returned a malformed media link");
      }
      // Only ever redirect users to the Data API itself.
      if (new URL(body.url).origin !== origin.origin) throw new Error("Catalog API returned a media link on another origin");
      return { url: body.url, expiresAt: body.expiresAt };
    },
  };
}
