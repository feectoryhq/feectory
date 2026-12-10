// One check for "may this person use the workspace?", shared by the dashboard
// middleware, the media route, the OAuth consent page and the MCP server, so a
// future subscription gate changes one function.

import { hasPilotAccess } from "./pilot-access";

export type WorkspaceAccess =
  | { allowed: true }
  | { allowed: false; reason: "signed_out" | "pending" | "subscription_required" };

export function getWorkspaceAccess(user: { email?: string | null } | null | undefined): WorkspaceAccess {
  if (!user) return { allowed: false, reason: "signed_out" };
  if (!hasPilotAccess(user)) return { allowed: false, reason: "pending" };
  return { allowed: true };
}

/** What to tell someone without access, by reason. */
export const ACCESS_MESSAGES: Record<Exclude<WorkspaceAccess, { allowed: true }>["reason"], string> = {
  signed_out: "Sign in to Feectory first.",
  pending: "Your Feectory account doesn't have workspace access yet.",
  subscription_required: "Your Feectory plan doesn't include the workspace.",
};
