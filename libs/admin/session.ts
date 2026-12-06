// Who may use /admin: a signed-in user listed in ADMIN_EMAILS, on a server
// with CATALOG_API_URL and CATALOG_ADMIN_KEY set. Pages call requireAdmin();
// server actions call adminForAction(), because every action must check again.

import "server-only";
import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/libs/pilot-access";
import { createClient } from "@/libs/supabase/server";
import { createAdminClient, readAdminConfig, type AdminClient } from "./client";

export interface AdminSession {
  email: string;
  api: AdminClient;
}

async function signedInEmail(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.email?.toLowerCase() ?? null;
}

function config() {
  return readAdminConfig({ CATALOG_API_URL: process.env.CATALOG_API_URL, CATALOG_ADMIN_KEY: process.env.CATALOG_ADMIN_KEY });
}

// Users only ever see a 404; in development, say why in the server log.
function hidden(reason: string): never {
  if (process.env.NODE_ENV === "development") console.warn(`/admin is hidden: ${reason}`);
  notFound();
}

/** For pages: 404 unless the admin is configured and the user is an admin. */
export async function requireAdmin(): Promise<AdminSession> {
  const settings = config();
  if (!settings) hidden("set CATALOG_API_URL and CATALOG_ADMIN_KEY.");
  const email = await signedInEmail();
  if (!email) redirect("/signin");
  if (!isAdmin({ email })) hidden("the signed-in email isn't in ADMIN_EMAILS.");
  return { email, api: createAdminClient(settings, email) };
}

/** For server actions: the session, or null when the caller isn't an admin. */
export async function adminForAction(): Promise<AdminSession | null> {
  const settings = config();
  if (!settings) return null;
  const email = await signedInEmail();
  if (!email || !isAdmin({ email })) return null;
  return { email, api: createAdminClient(settings, email) };
}
