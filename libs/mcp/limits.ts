// MCP rate limits.
//
// Burst (per minute): on Cloudflare Workers, one Rate Limiting binding per
// class (limits fixed in wrangler.jsonc); elsewhere, an in-memory token bucket
// per process (exact on one `next start` process, best effort on serverless).
// Unauthenticated per-IP limits never touch the database.
//
// Daily (per user, across clients): Postgres, via mcp_begin_call (see
// supabase/migrations/202612110002_mcp_usage.sql and libs/mcp/store.ts).

export type QuotaClass = "read" | "detail" | "media" | "write";
export type BurstKey = QuotaClass | "ip";

export const QUOTA_CLASSES: readonly QuotaClass[] = ["read", "detail", "media", "write"];

const READ_TOOLS = new Set(["search", "search_library", "list_apps", "list_app_items", "list_saved_items", "list_collections", "get_collection", "list_projects", "get_project"]);
const DETAIL_TOOLS = new Set(["get_item", "get_slideshow", "fetch"]);
const WRITE_TOOLS = new Set(["save_item", "create_project", "update_project_brief", "add_project_references", "save_hook_draft", "save_script_draft", "save_slideshow_draft"]);

/** The quota classes one tool call uses; [] for unknown tools (the SDK rejects them). */
export function classesForCall(tool: string, args: unknown): QuotaClass[] {
  if (READ_TOOLS.has(tool)) return ["read"];
  if (WRITE_TOOLS.has(tool)) return ["write"];
  if (DETAIL_TOOLS.has(tool)) {
    const media = tool === "get_item" && Boolean(args && typeof args === "object" && (args as { include_media?: unknown }).include_media === true);
    return media ? ["detail", "media"] : ["detail"];
  }
  return [];
}

// Configuration ------------------------------------------------------------------------

export const DEFAULT_PER_MINUTE: Record<BurstKey, number> = { ip: 60, read: 30, detail: 20, media: 10, write: 10 };
export const DEFAULT_PER_DAY: Record<QuotaClass, number> = { read: 500, detail: 300, media: 100, write: 300 };

export interface LimitsConfig {
  /** Burst limits for the in-memory limiter (Node). Workers use the bindings' own limits. */
  perMinute: Record<BurstKey, number>;
  /** Daily limits per user; 0 means unlimited. */
  perDay: Record<QuotaClass, number>;
  /** False turns the in-memory burst limiter off (MCP_BURST_LIMITS=off). */
  burstEnabled: boolean;
}

function readInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

export function resolveLimits(env: Record<string, string | undefined>): LimitsConfig {
  const perMinute = { ...DEFAULT_PER_MINUTE };
  for (const key of Object.keys(perMinute) as BurstKey[]) {
    perMinute[key] = readInt(env[`MCP_LIMIT_${key.toUpperCase()}_PER_MINUTE`], perMinute[key]);
  }
  const perDay = { ...DEFAULT_PER_DAY };
  for (const key of QUOTA_CLASSES) {
    perDay[key] = readInt(env[`MCP_LIMIT_${key.toUpperCase()}_PER_DAY`], perDay[key]);
  }
  return { perMinute, perDay, burstEnabled: env.MCP_BURST_LIMITS?.trim().toLowerCase() !== "off" };
}

// Burst limiters -------------------------------------------------------------------------

export interface BurstLimiter {
  /** True when `key` may make one more request for this class. */
  allow(cls: BurstKey, key: string): Promise<boolean>;
}

/** Cloudflare Workers Rate Limiting binding. */
export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export const BINDING_NAMES: Record<BurstKey, string> = {
  ip: "MCP_RL_IP",
  read: "MCP_RL_READ",
  detail: "MCP_RL_DETAIL",
  media: "MCP_RL_MEDIA",
  write: "MCP_RL_WRITE",
};

/** A token bucket per key, refilled continuously, in one process's memory. */
export class MemoryBurstLimiter implements BurstLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();

  constructor(
    private perMinute: Record<BurstKey, number>,
    private maxKeys = 10_000,
    private now: () => number = Date.now
  ) {}

  async allow(cls: BurstKey, key: string): Promise<boolean> {
    const capacity = this.perMinute[cls];
    if (!capacity) return true;
    const id = `${cls}:${key}`;
    const t = this.now();
    const bucket = this.buckets.get(id) ?? { tokens: capacity, at: t };
    bucket.tokens = Math.min(capacity, bucket.tokens + ((t - bucket.at) / 60_000) * capacity);
    bucket.at = t;
    // Re-insert so the map's order is least recently used first.
    this.buckets.delete(id);
    const ok = bucket.tokens >= 1;
    if (ok) bucket.tokens -= 1;
    this.buckets.set(id, bucket);
    while (this.buckets.size > this.maxKeys) {
      const oldest = this.buckets.keys().next().value;
      if (oldest === undefined) break;
      this.buckets.delete(oldest);
    }
    return ok;
  }
}

/** Uses each class's Workers binding when present, the in-memory limiter otherwise. */
export class PlatformBurstLimiter implements BurstLimiter {
  private warned = new Set<BurstKey>();

  constructor(
    private bindings: Partial<Record<BurstKey, RateLimitBinding>>,
    private fallback: BurstLimiter | null,
    private onWorkers: boolean
  ) {}

  async allow(cls: BurstKey, key: string): Promise<boolean> {
    const binding = this.bindings[cls];
    if (binding) {
      try {
        return (await binding.limit({ key: `${cls}:${key}` })).success;
      } catch (error) {
        // Fail open on a limiter outage: the daily quota still bounds use.
        console.error("Rate limit binding failed", cls, error instanceof Error ? error.message : error);
        return true;
      }
    }
    if (this.onWorkers && !this.warned.has(cls)) {
      this.warned.add(cls);
      console.warn(`No ${BINDING_NAMES[cls]} rate limit binding; using an in-memory limit for "${cls}".`);
    }
    return this.fallback ? this.fallback.allow(cls, key) : true;
  }
}

/** Picks the bindings out of a Workers env object. */
export function bindingsFrom(env: Record<string, unknown> | null | undefined): Partial<Record<BurstKey, RateLimitBinding>> {
  const out: Partial<Record<BurstKey, RateLimitBinding>> = {};
  if (!env) return out;
  for (const [cls, name] of Object.entries(BINDING_NAMES) as [BurstKey, string][]) {
    const b = env[name] as RateLimitBinding | undefined;
    if (b && typeof b.limit === "function") out[cls] = b;
  }
  return out;
}

// One limiter per process, so in-memory buckets survive between requests.
let memoryLimiter: MemoryBurstLimiter | null = null;

export function sharedMemoryLimiter(perMinute: Record<BurstKey, number>): MemoryBurstLimiter {
  memoryLimiter ??= new MemoryBurstLimiter(perMinute);
  return memoryLimiter;
}
