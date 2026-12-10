// What the billing settings page shows. Plain data, built on the server and
// passed to the client view, plus the wording for each subscription state.

import { isEntitledStatus, needsPaymentFix } from "./access";
import type { BillingInterval } from "./config";

/** The subscription fields the page needs. */
export interface SubscriptionSummary {
  status: string;
  interval: BillingInterval | null;
  trialEnd: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  cancelAt: string | null;
  endedAt: string | null;
}

export interface PlanOption {
  interval: BillingInterval;
  /** Formatted price, e.g. "€12.00 per month", or null when Stripe couldn't be reached. */
  price: string | null;
}

export type BillingView =
  /** No Stripe keys: everyone with access keeps it, nothing to pay. */
  | { mode: "disabled" }
  /** Billing is on but this deployment's settings are incomplete. */
  | { mode: "unavailable" }
  | {
      mode: "enabled";
      /** Pilot users and admins have access without paying. */
      comped: boolean;
      subscription: SubscriptionSummary | null;
      plans: PlanOption[];
      /** Free trial days a new subscription would get; 0 when none. */
      trialDays: number;
      /** Set after coming back from Stripe Checkout. */
      checkout: "success" | "canceled" | null;
      /** EU VAT is added at checkout. */
      automaticTax: boolean;
    };

export type PlanTone = "success" | "neutral" | "warning";

export interface PlanDescription {
  statusLabel: string;
  tone: PlanTone;
  /** One line about the next date that matters. */
  detail: string;
  /** Shown as a warning when the user needs to act. */
  warning: string | null;
}

const STATUS_LABELS: Record<string, string> = {
  trialing: "Free trial",
  active: "Active",
  past_due: "Payment failed",
  unpaid: "Unpaid",
  canceled: "Canceled",
  incomplete: "Incomplete",
  incomplete_expired: "Expired",
  paused: "Paused",
};

export const INTERVAL_LABELS: Record<BillingInterval, { name: string; per: string }> = {
  monthly: { name: "Monthly", per: "per month" },
  yearly: { name: "Yearly", per: "per year" },
};

/** "Dec 26, 2026", in UTC so the server and browser agree. */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

/** "€12.00 per month" from a Stripe price amount in minor units. */
export function formatPrice(unitAmount: number | null | undefined, currency: string | null | undefined, interval: BillingInterval): string | null {
  if (typeof unitAmount !== "number" || !currency) return null;
  try {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(
      unitAmount / 10 ** fractionDigits(currency),
    );
    return `${amount} ${INTERVAL_LABELS[interval].per}`;
  } catch {
    return null;
  }
}

function fractionDigits(currency: string): number {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function planName(interval: BillingInterval | null): string {
  return interval ? `${INTERVAL_LABELS[interval].name} plan` : "Subscription";
}

/** Status pill, date line and any warning for a subscription. */
export function describeSubscription(sub: SubscriptionSummary): PlanDescription {
  const statusLabel = STATUS_LABELS[sub.status] ?? sub.status;
  const periodEnd = formatDate(sub.currentPeriodEnd);
  const cancelDate = formatDate(sub.cancelAt) ?? (sub.cancelAtPeriodEnd ? periodEnd : null);

  if (needsPaymentFix(sub.status)) {
    return {
      statusLabel,
      tone: "warning",
      detail: periodEnd ? `Current period ends ${periodEnd}` : "Your last payment didn't go through",
      warning:
        sub.status === "unpaid"
          ? "We couldn't collect your last payments, so the workspace is locked. Update your payment method to restore access."
          : "Your last payment failed. Update your payment method to keep access; we'll retry the charge automatically.",
    };
  }

  switch (sub.status) {
    case "trialing": {
      const trialEnd = formatDate(sub.trialEnd);
      const detail = cancelDate ? `Free trial ends ${trialEnd ?? cancelDate}; the plan won't renew` : trialEnd ? `Free trial ends ${trialEnd}, then billing starts` : "Free trial";
      return { statusLabel, tone: "success", detail, warning: null };
    }
    case "active":
      return {
        statusLabel: cancelDate ? "Canceling" : statusLabel,
        tone: cancelDate ? "neutral" : "success",
        detail: cancelDate ? `Ends ${cancelDate}; you keep access until then` : periodEnd ? `Renews ${periodEnd}` : "Active",
        warning: null,
      };
    case "canceled": {
      const ended = formatDate(sub.endedAt);
      return { statusLabel, tone: "neutral", detail: ended ? `Ended ${ended}` : "This subscription has ended", warning: null };
    }
    case "incomplete":
      return { statusLabel, tone: "warning", detail: "The first payment hasn't completed", warning: "Finish the payment from the billing portal to start your plan." };
    default:
      return { statusLabel, tone: "neutral", detail: "This subscription is not active", warning: null };
  }
}

export interface BillingSections {
  /** The note after coming back from Checkout. */
  checkoutNotice: "subscribed" | "pending" | "canceled" | null;
  /** A failed-payment warning with a link to fix it. */
  warning: string | null;
  showCurrentPlan: boolean;
  showPilotPlan: boolean;
  /** The subscribe card. Hidden while a just-paid checkout is still being confirmed. */
  showSubscribe: boolean;
  /** True when the user can use the workspace. */
  hasAccess: boolean;
}

/** Which parts of the billing page to show. */
export function billingSections(view: Extract<BillingView, { mode: "enabled" }>): BillingSections {
  const { subscription, comped, checkout } = view;
  const entitled = isEntitledStatus(subscription?.status);
  const hasAccess = entitled || comped;
  const pending = checkout === "success" && !hasAccess;
  return {
    checkoutNotice: checkout === "success" ? (pending ? "pending" : "subscribed") : checkout === "canceled" ? "canceled" : null,
    warning: subscription ? describeSubscription(subscription).warning : null,
    showCurrentPlan: !!subscription,
    showPilotPlan: comped && !entitled,
    showSubscribe: !hasAccess && !pending && view.plans.length > 0,
    hasAccess,
  };
}
