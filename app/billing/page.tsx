import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import config from "@/config";
import BillingPanel from "@/components/dashboard/billing/BillingPanel";
import { billingEnabled, loadBillingView } from "@/libs/billing/server";
import { routes } from "@/libs/dashboard/routes";
import { createClient } from "@/libs/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Billing · Feectory",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Where signed-in users without a working plan subscribe or fix a failed
// payment, and where Stripe Checkout returns to. It sits outside /dashboard
// on purpose: the dashboard layout sends the whole catalog to the browser, and
// people without a plan must not receive it.
export default async function BillingPage({ searchParams }: { searchParams: SearchParams }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(config.auth.loginUrl);
  if (!billingEnabled()) redirect(config.auth.callbackUrl);

  const params = await searchParams;
  const billing = await loadBillingView({ checkout: first(params.checkout), sessionId: first(params.session_id) });

  return (
    <div className="min-h-screen bg-fc-panel px-4 py-10 text-fc-ink md:py-16">
      <main className="mx-auto flex w-full max-w-[640px] flex-col gap-6">
        <Link href={routes.library} className="flex items-center gap-2 text-fc-ink no-underline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" width={14} height={24} alt="" aria-hidden="true" />
          <span className="text-[17px] font-bold tracking-[-0.02em]">{config.appName}</span>
        </Link>
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 text-[26px] font-semibold leading-8 tracking-[-0.02em]">Billing</h1>
          <p className="m-0 text-[15px] leading-[22px] text-fc-muted">Signed in as {user.email}.</p>
        </div>
        <BillingPanel billing={billing} standalone />
      </main>
    </div>
  );
}
