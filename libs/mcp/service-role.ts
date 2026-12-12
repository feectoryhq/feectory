// The Supabase service-role client for the MCP server. This is the only
// module that reads SUPABASE_SERVICE_ROLE_KEY (ESLint keeps it that way), and
// it only ever hands out a store bound to one verified user.

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { StoreError, SupabaseUserStore, type UserStore } from "./store";

let adminClient: SupabaseClient | null = null;

/** The service-role client, created once per isolate. Null when not configured. */
function serviceRoleClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  adminClient ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  return adminClient;
}

/** The store for one verified user. */
export function userStoreFor(userId: string): UserStore {
  const db = serviceRoleClient();
  if (!db) throw new StoreError("SUPABASE_SERVICE_ROLE_KEY is not set");
  return new SupabaseUserStore(db, userId);
}
