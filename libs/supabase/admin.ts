// Supabase client with the service-role key, which bypasses row-level
// security. Only server code that must write on a user's behalf without their
// session (the Stripe webhook) uses it. Importing it from a client component
// fails the build, so the key can never reach the browser.

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function createAdminClient(serviceRoleKey: string): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
