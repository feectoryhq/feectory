"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { needsPaymentFix } from "@/libs/billing/access";
import { routes } from "@/libs/dashboard/routes";
import { createClient } from "@/libs/supabase/client";
import { Button } from "../ui";
import { openBillingPortal } from "./actions";

// Workspace-wide notice when a subscription payment has failed. Access itself
// is decided on the server (middleware); this only tells the user and links
// straight to the payment form. With billing off there is no subscription
// row, so nothing shows. The billing page shows its own, fuller notice.
export default function PaymentNotice() {
  const pathname = usePathname();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("subscriptions")
      .select("status")
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setStatus((data as { status: string } | null)?.status ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!needsPaymentFix(status) || pathname === routes.settings) return null;

  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#F1D9A6] bg-[#FFF8EA] px-4 py-3 text-sm text-[#6B4300] md:px-6 lg:px-10">
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">Your last payment failed.</strong> Update your payment method to keep access to your workspace.
      </span>
      <Button
        size="sm"
        variant="primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await openBillingPortal("payment_method_update");
          setBusy(false);
        }}
      >
        Update payment method
      </Button>
    </div>
  );
}
