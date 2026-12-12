import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ACCESS_MESSAGES, sessionWorkspaceAccess } from "@/libs/access";
import { routes } from "@/libs/dashboard/routes";
import { getMcpConfig } from "@/libs/mcp/config";
import { CONSENT_ABILITIES, CONSENT_LIMITS, describeRedirect, isAuthorizationId, safeClientRedirect } from "@/libs/mcp/consent";
import { signInPath } from "@/libs/safe-redirect";
import { createClient } from "@/libs/supabase/server";
import { ConsentButtons, RedirectNow, SwitchAccount } from "./ConsentButtons";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Connect an assistant · Feectory",
  robots: { index: false, follow: false },
};

function Card({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-fc-panel px-4 py-10 text-fc-ink">
      <section className="flex w-full max-w-[480px] flex-col gap-4 rounded-2xl border border-fc-line bg-white px-6 py-8 sm:px-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" width={19} height={32} alt="" aria-hidden="true" />
        <h1 className="m-0 text-xl font-semibold leading-7">{title}</h1>
        {children}
      </section>
    </div>
  );
}

// Supabase Auth's OAuth 2.1 server sends people here to approve a connector
// (an MCP client such as Claude or ChatGPT). Middleware sends signed-out
// visitors to sign in first, keeping `authorization_id` in `next`.
export default async function ConsentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const authorizationId = typeof params.authorization_id === "string" ? params.authorization_id : null;
  if (!isAuthorizationId(authorizationId)) {
    return (
      <Card title="This link isn't valid">
        <p className="m-0 text-sm leading-[21px] text-fc-muted">Start connecting Feectory again from your assistant.</p>
      </Card>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(signInPath(`/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`));

  if (!getMcpConfig().ok) {
    return (
      <Card title="MCP isn't set up on this server">
        <p className="m-0 text-sm leading-[21px] text-fc-muted">This Feectory deployment doesn’t accept assistant connections yet. Deny to tell your assistant.</p>
        <ConsentButtons authorizationId={authorizationId} canApprove={false} />
      </Card>
    );
  }

  const access = await sessionWorkspaceAccess(supabase, user);
  if (!access.allowed) {
    const needsPlan = access.reason === "subscription_required";
    return (
      <Card title={needsPlan ? "Connecting an assistant needs an active plan" : "Your account can't connect an assistant yet"}>
        <p className="m-0 text-sm leading-[21px] text-fc-muted">
          {ACCESS_MESSAGES[access.reason]} You are signed in as {user.email}.{" "}
          {needsPlan ? "Subscribe or update your payment, then connect again from your assistant. For now, deny to let your assistant know." : "Deny to let your assistant know."}
        </p>
        {needsPlan && (
          <a href={routes.billing} className="self-start text-sm font-medium text-fc-accent">
            Go to billing
          </a>
        )}
        <ConsentButtons authorizationId={authorizationId} canApprove={false} />
      </Card>
    );
  }

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (error || !data) {
    return (
      <Card title="This request has expired">
        <p className="m-0 text-sm leading-[21px] text-fc-muted">It may have been answered already. Start connecting Feectory again from your assistant.</p>
      </Card>
    );
  }
  if (!("authorization_id" in data)) {
    // Already approved before: go straight back to the assistant.
    const url = safeClientRedirect(data.redirect_url);
    return <Card title="Already connected">{url ? <RedirectNow url={url} /> : <p className="m-0 text-sm text-fc-muted">Return to your assistant.</p>}</Card>;
  }
  if (data.user?.id && data.user.id !== user.id) {
    return (
      <Card title="This request is for another account">
        <p className="m-0 text-sm leading-[21px] text-fc-muted">Sign in with the account you started from, then try again.</p>
      </Card>
    );
  }

  const clientName = data.client?.name?.trim() || "An assistant";
  const redirectInfo = describeRedirect(data.redirect_uri);
  const [before, ...rest] = redirectInfo.host ? data.redirect_uri.split(redirectInfo.host) : [data.redirect_uri];
  const switchHref = signInPath(`/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`);

  return (
    <Card
      title={
        <>
          <strong>{clientName}</strong> wants to use your Feectory account
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-fc-ink-2">It will be sent back to</span>
        <code className="break-all rounded-[10px] border border-fc-line bg-fc-panel px-3 py-2 font-mono text-[13px] text-fc-ink-2">
          {redirectInfo.host ? (
            <>
              {before}
              <strong className="text-fc-ink">{redirectInfo.host}</strong>
              {rest.join(redirectInfo.host)}
            </>
          ) : (
            data.redirect_uri
          )}
        </code>
        <p className="m-0 text-xs leading-[18px] text-fc-muted">Only approve if you started this from your assistant just now. The name above is chosen by the app itself.</p>
        {redirectInfo.kind === "insecure" && (
          <p role="note" className="m-0 rounded-[10px] bg-[#FFF4E0] px-3 py-2 text-xs leading-[18px] text-[#7A4B00]">
            This app will receive your access over an unencrypted connection.
          </p>
        )}
        {redirectInfo.kind === "custom" && (
          <p role="note" className="m-0 text-xs leading-[18px] text-fc-muted">
            This opens an app on your computer through the <code>{redirectInfo.scheme}://</code> link.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-fc-ink-2">It will be able to</span>
        <ul className="m-0 flex list-disc flex-col gap-1 pl-5 text-sm leading-[21px] text-fc-ink-2">
          {CONSENT_ABILITIES.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="m-0 text-xs leading-[18px] text-fc-muted">{CONSENT_LIMITS} You can disconnect it any time in Settings → Connections.</p>
      </div>

      <p className="m-0 text-[13px] text-fc-muted">
        Signed in as <span className="font-medium text-fc-ink">{user.email}</span>.{" "}
        <SwitchAccount href={switchHref} />
      </p>

      <ConsentButtons authorizationId={authorizationId} />
    </Card>
  );
}
