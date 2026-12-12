"use server";

import { ACCESS_MESSAGES, sessionWorkspaceAccess } from "@/libs/access";
import { getMcpConfig } from "@/libs/mcp/config";
import { isAuthorizationId, safeClientRedirect } from "@/libs/mcp/consent";
import { createClient } from "@/libs/supabase/server";

export type DecisionResult = { ok: true; redirectUrl: string } | { ok: false; error: string };

const EXPIRED = "This request has expired or was already answered. Start again from your assistant.";

// Approve re-checks everything instead of trusting the rendered page: MCP
// config, the session, workspace access (it may have been removed since), the
// redirect URI, and that the authorization still exists and belongs to this user.
export async function approveConsent(authorizationId: string): Promise<DecisionResult> {
  if (!getMcpConfig().ok) return { ok: false, error: "Assistant connections aren't enabled on this Feectory instance." };
  if (!isAuthorizationId(authorizationId)) return { ok: false, error: EXPIRED };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your session ended. Sign in again, then start again from your assistant." };
  const access = await sessionWorkspaceAccess(supabase, user);
  if (!access.allowed) return { ok: false, error: `${ACCESS_MESSAGES[access.reason]} It can't connect an assistant until then.` };

  const details = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (details.error || !details.data || !("authorization_id" in details.data) || details.data.user?.id !== user.id) {
    return { ok: false, error: EXPIRED };
  }
  if (!safeClientRedirect(details.data.redirect_uri)) {
    return { ok: false, error: EXPIRED };
  }

  const { data, error } = await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true });
  const redirectUrl = safeClientRedirect(data?.redirect_url);
  if (error || !redirectUrl) return { ok: false, error: EXPIRED };
  return { ok: true, redirectUrl };
}

export async function denyConsent(authorizationId: string): Promise<DecisionResult> {
  if (!isAuthorizationId(authorizationId)) return { ok: false, error: EXPIRED };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Your session ended. Sign in again, then start again from your assistant." };

  const { data, error } = await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true });
  const redirectUrl = safeClientRedirect(data?.redirect_url);
  if (error || !redirectUrl) return { ok: false, error: EXPIRED };
  return { ok: true, redirectUrl };
}
