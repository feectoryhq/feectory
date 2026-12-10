import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import config from "@/config";
import { createClient } from "@/libs/supabase/server";
import { hasPilotAccess } from "@/libs/pilot-access";
import { billingEnabled } from "@/libs/billing/server";
import { routes } from "@/libs/dashboard/routes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Access pending · Feectory",
  robots: { index: false, follow: false },
};

// Middleware sends signed-in users who are not on the pilot list here when
// billing is off. With billing on, they subscribe from the billing page instead.
export default async function AccessPending() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect(config.auth.loginUrl);
  if (hasPilotAccess(user)) redirect(config.auth.callbackUrl);
  if (billingEnabled()) redirect(routes.settings);

  return (
    <div className="flex min-h-screen items-center justify-center bg-fc-panel px-4 text-fc-ink">
      <section className="flex w-full max-w-[440px] flex-col items-center gap-3 rounded-2xl border border-fc-line bg-white px-8 py-12 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" width={19} height={32} alt="" aria-hidden="true" />
        <span className="mt-2 inline-flex h-6 items-center rounded-full bg-fc-accent-tint px-2.5 text-xs font-semibold text-fc-accent-ink">Early access</span>
        <h1 className="m-0 text-xl font-semibold">Your pilot access is pending</h1>
        <p className="m-0 text-sm leading-[21px] text-fc-muted">You are signed in as {user.email}, but this account is not on the pilot list yet.</p>
        <Link href="/#waitlist" className="mt-3 inline-flex h-10 items-center rounded-[10px] bg-fc-accent px-4 text-sm font-medium text-white no-underline hover:bg-fc-accent-hover">
          Join the waitlist
        </Link>
      </section>
    </div>
  );
}
