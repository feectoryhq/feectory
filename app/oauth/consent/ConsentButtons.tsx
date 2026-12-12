"use client";

import { useEffect, useState, useTransition } from "react";
import { createClient } from "@/libs/supabase/client";
import { approveConsent, denyConsent, type DecisionResult } from "./actions";

// Redirects go through window.location rather than a server redirect, so
// loopback (http://127.0.0.1:…) and custom-scheme (vscode://…) URIs from CLI
// and desktop assistants work as well as https ones.
function go(result: DecisionResult, setError: (error: string) => void) {
  if (result.ok) window.location.assign(result.redirectUrl);
  else setError(result.error);
}

export function ConsentButtons({ authorizationId, canApprove = true }: { authorizationId: string; canApprove?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const decide = (action: typeof approveConsent) => startTransition(async () => go(await action(authorizationId), setError));

  return (
    <div className="flex w-full flex-col gap-3">
      {error && (
        <p role="alert" className="m-0 rounded-[10px] bg-[#FDECEC] px-3 py-2 text-sm text-[#9B1C1C]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => decide(denyConsent)}
          className="inline-flex h-10 items-center rounded-[10px] border border-fc-field bg-white px-4 text-sm font-medium text-fc-ink hover:bg-fc-panel disabled:opacity-60"
        >
          Deny
        </button>
        {canApprove && (
          <button
            type="button"
            disabled={pending}
            onClick={() => decide(approveConsent)}
            className="inline-flex h-10 items-center rounded-[10px] bg-fc-accent px-4 text-sm font-medium text-white hover:bg-fc-accent-hover disabled:opacity-60"
          >
            {pending ? "Working…" : "Approve"}
          </button>
        )}
      </div>
    </div>
  );
}

/** Sends the browser on when consent was already given. */
export function RedirectNow({ url }: { url: string }) {
  useEffect(() => {
    window.location.assign(url);
  }, [url]);
  return (
    <a href={url} className="text-sm font-medium text-fc-accent">
      Continue to your assistant
    </a>
  );
}

/** Signs out, then back to sign-in with this consent request kept. */
export function SwitchAccount({ href }: { href: string }) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await createClient().auth.signOut().catch(() => {});
        window.location.assign(href);
      }}
      className="border-0 bg-transparent p-0 text-[13px] font-medium text-fc-accent hover:text-fc-accent-hover"
    >
      Not you? Switch account
    </button>
  );
}
