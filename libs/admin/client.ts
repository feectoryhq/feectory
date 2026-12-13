// Calls the Data API's admin endpoints with CATALOG_ADMIN_KEY. The key must
// never reach the browser: only libs/admin/session.ts (marked server-only)
// creates clients, for server components and server actions.

import { parseApiBaseUrl } from "@/libs/catalog/api";
import type { SignedMedia } from "@/libs/catalog/types";
import type { MediaVariant } from "@/types/dashboard";
import type {
  AdminApp,
  AdminAppInput,
  AdminItem,
  AdminItemInput,
  AdminItemMedia,
  AdminItemSummary,
  AuditEntry,
  BulkRemove,
  PrefillRequest,
  PrefillResult,
  StatusChange,
  UploadComplete,
  UploadRequest,
  UploadTicket,
} from "./types";

const TIMEOUT_MS = 15_000;
const PREFILL_TIMEOUT_MS = 30_000;

/** An error from the Data API; `message` is safe to show to the admin. */
export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface AdminConfig {
  baseUrl: string;
  adminKey: string;
}

/** The admin is available only when both the Data API URL and the admin key are set. */
export function readAdminConfig(env: { CATALOG_API_URL?: string; CATALOG_ADMIN_KEY?: string }): AdminConfig | null {
  const url = env.CATALOG_API_URL?.trim();
  const key = env.CATALOG_ADMIN_KEY?.trim();
  if (!url || !key) return null;
  return { baseUrl: parseApiBaseUrl(url).origin, adminKey: key };
}

export interface ItemQuery {
  status?: string;
  app?: string;
  q?: string;
  limit?: number;
  offset?: number;
}

export function createAdminClient(config: AdminConfig, actor: string, fetchImpl: typeof fetch = fetch) {
  async function call<T>(method: string, path: string, body?: unknown, timeoutMs = TIMEOUT_MS): Promise<T> {
    let res: Response;
    try {
      res = await fetchImpl(`${config.baseUrl}/admin/v1${path}`, {
        method,
        headers: {
          authorization: `Bearer ${config.adminKey}`,
          "x-admin-actor": actor,
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new AdminApiError(502, "The Data API didn't respond. Try again.");
    }
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const message = data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string" ? (data as { error: string }).error : "";
      // Never echo auth details; the admin only needs to know it's misconfigured.
      if (res.status === 401 || res.status === 500) throw new AdminApiError(res.status, "The admin isn't set up correctly on the server.");
      throw new AdminApiError(res.status, message || `The Data API returned ${res.status}.`);
    }
    return data as T;
  }

  const enc = encodeURIComponent;
  return {
    listApps: () => call<{ appGroups: string[]; apps: AdminApp[] }>("GET", "/apps"),
    getApp: (slug: string) => call<AdminApp>("GET", `/apps/${enc(slug)}`),
    saveApp: (slug: string, input: AdminAppInput) => call<AdminApp>("PUT", `/apps/${enc(slug)}`, input),
    setAppStatus: (slug: string, change: StatusChange) => call<AdminApp>("POST", `/apps/${enc(slug)}/status`, change),

    listItems: (query: ItemQuery = {}) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
      const qs = params.toString();
      return call<{ items: AdminItemSummary[]; hasMore: boolean }>("GET", `/items${qs ? `?${qs}` : ""}`);
    },
    getItem: (id: string) => call<AdminItem>("GET", `/items/${enc(id)}`),
    saveItem: (id: string, input: AdminItemInput) => call<AdminItem>("PUT", `/items/${enc(id)}`, input),
    setItemStatus: (id: string, change: StatusChange) => call<AdminItem>("POST", `/items/${enc(id)}/status`, change),

    bulkRemove: (input: BulkRemove) => call<{ items: number; apps: number }>("POST", "/remove", input),
    audit: (query: { type?: string; target?: string; before?: number; limit?: number } = {}) => {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== "") params.set(key, String(value));
      const qs = params.toString();
      return call<{ entries: AuditEntry[] }>("GET", `/audit${qs ? `?${qs}` : ""}`);
    },

    startUpload: (input: UploadRequest) => call<UploadTicket>("POST", "/uploads", input),
    completeUpload: (sha256: string, details: UploadComplete) => call<AdminItemMedia>("POST", `/uploads/${enc(sha256)}/complete`, details),
    prefillUrl: (input: PrefillRequest) => call<PrefillResult>("POST", "/prefill", input, PREFILL_TIMEOUT_MS),
    previewUrl: async (sha256: string, variant: MediaVariant): Promise<string | null> => {
      try {
        return (await call<SignedMedia>("GET", `/media/${enc(sha256)}/${variant}`)).url;
      } catch (error) {
        if (error instanceof AdminApiError && error.status === 404) return null;
        throw error;
      }
    },
  };
}

export type AdminClient = ReturnType<typeof createAdminClient>;
