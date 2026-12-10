// Who may use the workspace. This is the server-side check behind every
// /dashboard request (middleware) and hosted video (/api/media); the UI only
// mirrors it.
//
// - Pilot users and admins (PILOT_EMAILS, ADMIN_EMAILS) always have access.
// - Billing off (no Stripe keys, e.g. self-hosted): nothing else changes;
//   everyone else sees the pending-access screen as before.
// - Billing on: a subscription that is active, trialing or past_due gives
//   access. past_due is the grace period while Stripe retries a failed
//   payment, so users keep working while they fix their card. Anything else
//   (unpaid, canceled, incomplete, paused, no subscription) only reaches the
//   billing page, where they can subscribe or fix their payment.
//
// No dependencies beyond pilot-access, so middleware can import it.

import { hasPilotAccess } from "@/libs/pilot-access";
import { routes } from "@/libs/dashboard/routes";

/** Stripe subscription statuses, as stored in the subscriptions table. */
export const SUBSCRIPTION_STATUSES = ["trialing", "active", "past_due", "unpaid", "canceled", "incomplete", "incomplete_expired", "paused"] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

const ENTITLED: ReadonlySet<string> = new Set<SubscriptionStatus>(["trialing", "active", "past_due"]);
const PAYMENT_PROBLEM: ReadonlySet<string> = new Set<SubscriptionStatus>(["past_due", "unpaid"]);

/** True for statuses that unlock the workspace. */
export function isEntitledStatus(status: string | null | undefined): boolean {
  return !!status && ENTITLED.has(status);
}

/** True when a failed payment needs the user to update their payment method. */
export function needsPaymentFix(status: string | null | undefined): boolean {
  return !!status && PAYMENT_PROBLEM.has(status);
}

type MaybeUser = { email?: string | null } | null | undefined;

export interface AccessInput {
  user: MaybeUser;
  billingEnabled: boolean;
  /** Loads the user's subscription status; only called when it matters. */
  loadStatus: () => Promise<string | null>;
}

/** Whether a user may use the workspace and paid media. */
export async function canUseWorkspace({ user, billingEnabled, loadStatus }: AccessInput): Promise<boolean> {
  if (!user) return false;
  if (hasPilotAccess(user)) return true;
  if (!billingEnabled) return false;
  return isEntitledStatus(await loadStatus());
}

/** The billing page stays open to signed-in users without a plan, so they can subscribe. */
export function isBillingPage(pathname: string): boolean {
  return pathname === routes.settings || pathname === `${routes.settings}/`;
}

/**
 * Where to send a /dashboard request, or null to let it through.
 * `loadStatus` reads the user's subscription; it's skipped for pilot users
 * and when billing is off.
 */
export async function workspaceRedirect(pathname: string, input: AccessInput): Promise<string | null> {
  if (!input.user) return "/signin";
  if (await canUseWorkspace(input)) return null;
  if (!input.billingEnabled) return "/access-pending";
  return isBillingPage(pathname) ? null : routes.settings;
}
