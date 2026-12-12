// "May this person use the workspace?" with a reason when not, for the OAuth
// consent page and the MCP server. Same rule as libs/billing/access.ts, which
// gates /dashboard and /api/media:
//
// - Pilot users and admins (PILOT_EMAILS, ADMIN_EMAILS) always have access.
// - Billing off (no STRIPE_SECRET_KEY): nobody else does ("pending").
// - Billing on: a trialing, active or past_due subscription gives access;
//   anything else (or none) is "subscription_required".
//
// How the subscription is read is up to the caller: the consent page uses
// the person's cookie session (RLS), while /mcp uses the service role, since
// OAuth-client tokens are kept off the subscriptions table.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isEntitledStatus } from "./billing/access";
import { isBillingEnabled } from "./billing/config";
import { loadOwnSubscription } from "./billing/subscription";
import { hasPilotAccess } from "./pilot-access";

export type DeniedReason = "signed_out" | "pending" | "subscription_required";

export type WorkspaceAccess = { allowed: true } | { allowed: false; reason: DeniedReason };

export interface AccessCheck {
  user: { email?: string | null } | null | undefined;
  billingEnabled: boolean;
  /** The user's subscription status; only called with billing on, for people outside the pilot lists. */
  loadStatus: () => Promise<string | null>;
}

export async function getWorkspaceAccess({ user, billingEnabled, loadStatus }: AccessCheck): Promise<WorkspaceAccess> {
  if (!user) return { allowed: false, reason: "signed_out" };
  if (hasPilotAccess(user)) return { allowed: true };
  if (!billingEnabled) return { allowed: false, reason: "pending" };
  return isEntitledStatus(await loadStatus()) ? { allowed: true } : { allowed: false, reason: "subscription_required" };
}

/** Access for the signed-in user of a cookie session (their own subscription row, through RLS). */
export function sessionWorkspaceAccess(supabase: SupabaseClient, user: { id: string; email?: string | null } | null): Promise<WorkspaceAccess> {
  return getWorkspaceAccess({
    user,
    billingEnabled: isBillingEnabled(process.env),
    loadStatus: async () => (user ? (await loadOwnSubscription(supabase, user.id))?.status ?? null : null),
  });
}

/** What to tell someone without access, by reason. */
export const ACCESS_MESSAGES: Record<DeniedReason, string> = {
  signed_out: "Sign in to Feectory first.",
  pending: "Your Feectory account doesn't have workspace access yet.",
  subscription_required: "Your Feectory account needs an active plan to use the workspace and connect assistants.",
};
