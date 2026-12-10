import toast from "react-hot-toast";
import type { BillingInterval } from "@/libs/billing/config";

// Billing buttons ask the server for a Stripe page and go there. The server
// checks who is asking and what they may do; this only forwards the choice.

async function openStripePage(path: string, body: Record<string, unknown>): Promise<void> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (res.ok && data.url) {
      window.location.assign(data.url);
      return;
    }
    toast.error(data.error ?? "Something went wrong. Please try again.");
  } catch {
    toast.error("Couldn't reach the server. Check your connection and try again.");
  }
}

/** Opens Stripe Checkout for a new subscription. */
export function startCheckout(interval: BillingInterval): Promise<void> {
  return openStripePage("/api/billing/checkout", { interval });
}

/** Opens the Stripe Customer Portal, optionally straight at the payment method form. */
export function openBillingPortal(flow?: "payment_method_update"): Promise<void> {
  return openStripePage("/api/billing/portal", flow ? { flow } : {});
}
