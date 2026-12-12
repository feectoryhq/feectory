"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import type { BillingInterval } from "@/libs/billing/config";
import { INTERVAL_LABELS, billingSections, describeSubscription, planName } from "@/libs/billing/display";
import type { BillingSections, BillingView, PlanOption, SubscriptionSummary } from "@/libs/billing/display";
import { routes } from "@/libs/dashboard/routes";
import config from "@/config";
import { Button, SectionLabel, cx } from "../ui";
import { CardOutlineIcon, SectionHeader, SettingsCard, StatePill } from "../settings/parts";
import { openBillingPortal, startCheckout } from "./actions";

// Plan status and billing actions. Shown in Settings to people with access,
// and on the standalone /billing page to people who still need a plan.

type EnabledView = Extract<BillingView, { mode: "enabled" }>;

// Runs a billing action, disabling its button until the browser leaves for Stripe.
function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    await action();
    setBusy(false);
  };
  return [busy, run] as const;
}

function PeriodToggle({ options, value, onChange }: { options: BillingInterval[]; value: BillingInterval; onChange: (value: BillingInterval) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = (index + dir + options.length) % options.length;
    onChange(options[next]);
    refs.current[next]?.focus();
  }
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex gap-1 rounded-full bg-fc-chip p-1">
      {options.map((interval, i) => {
        const on = interval === value;
        return (
          <button
            key={interval}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(interval)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              "h-8 rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
              on ? "border-fc-field bg-white text-fc-ink" : "border-transparent bg-transparent text-[#5F5F6B] hover:text-fc-ink"
            )}
          >
            {INTERVAL_LABELS[interval].name}
          </button>
        );
      })}
    </div>
  );
}

function Notice({ tone, title, children, action }: { tone: "info" | "warning"; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cx(
        "flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border px-5 py-4 text-sm",
        tone === "warning" ? "border-[#F1D9A6] bg-[#FFF8EA] text-[#6B4300]" : "border-fc-line bg-fc-panel text-fc-ink-2"
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        {children && <span>{children}</span>}
      </div>
      {action}
    </div>
  );
}

function PaymentWarning({ message }: { message: string }) {
  const [busy, run] = useBusy();
  return (
    <Notice
      tone="warning"
      title="Payment needed"
      action={
        <Button variant="primary" disabled={busy} onClick={() => run(() => openBillingPortal("payment_method_update"))}>
          <CardOutlineIcon size={18} />
          Update payment method
        </Button>
      }
    >
      {message}
    </Notice>
  );
}

function CheckoutNotice({ notice, standalone }: { notice: BillingSections["checkoutNotice"]; standalone: boolean }) {
  const router = useRouter();
  if (notice === "canceled") {
    return <Notice tone="info" title="Checkout canceled">No changes were made and you weren&apos;t charged.</Notice>;
  }
  if (notice === "subscribed") {
    return (
      <Notice tone="info" title="You're subscribed" action={standalone ? <Button variant="primary" href={routes.library}>Open workspace</Button> : undefined}>
        Thanks! Your plan is active and the whole workspace is open.
      </Notice>
    );
  }
  if (notice !== "pending") return null;
  return (
    <Notice
      tone="info"
      title="Confirming your payment"
      action={
        <Button size="sm" onClick={() => router.refresh()}>
          Refresh
        </Button>
      }
    >
      Stripe is still confirming your subscription. This usually takes a few seconds; you won&apos;t be charged twice.
    </Notice>
  );
}

function CurrentPlan({ subscription }: { subscription: SubscriptionSummary }) {
  const [busy, run] = useBusy();
  const plan = describeSubscription(subscription);
  return (
    <SettingsCard aria-label="Current plan" className="flex flex-wrap items-start justify-between gap-6 p-5 md:p-6">
      <div className="flex flex-col gap-2.5">
        <SectionLabel as="span">Current plan</SectionLabel>
        <div className="flex items-center gap-2.5">
          <span className="text-2xl font-semibold tracking-[-0.02em]">{planName(subscription.interval)}</span>
          <StatePill tone={plan.tone}>{plan.statusLabel}</StatePill>
        </div>
        <span className="text-sm text-fc-ink-2">{plan.detail}</span>
      </div>
      <Button variant="primary" disabled={busy} onClick={() => run(() => openBillingPortal())}>
        Manage billing
      </Button>
      <p className="m-0 basis-full border-t border-fc-line-soft pt-4 text-[13px] text-fc-muted">
        Change your plan, update your payment method, download invoices or cancel in the Stripe billing portal.
      </p>
    </SettingsCard>
  );
}

function Subscribe({ plans, trialDays, automaticTax, returning }: { plans: PlanOption[]; trialDays: number; automaticTax: boolean; returning: boolean }) {
  const [interval, setPeriod] = useState<BillingInterval>(plans[0].interval);
  const [busy, run] = useBusy();
  const plan = plans.find((p) => p.interval === interval) ?? plans[0];
  return (
    <SettingsCard aria-labelledby="subscribe-heading" className="flex flex-col gap-5 p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeader
          id="subscribe-heading"
          title={returning ? "Subscribe again" : `Subscribe to ${config.appName}`}
          description="Full access to the library, apps, collections, projects, hooks and slideshows."
        />
        {plans.length > 1 && <PeriodToggle options={plans.map((p) => p.interval)} value={interval} onChange={setPeriod} />}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-2xl font-semibold tracking-[-0.02em]">{plan.price ?? "Price shown at checkout"}</span>
        <span className="text-[13px] text-fc-muted">
          {trialDays > 0 ? `${trialDays}-day free trial, then billed ${INTERVAL_LABELS[plan.interval].name.toLowerCase()}. ` : `Billed ${INTERVAL_LABELS[plan.interval].name.toLowerCase()}. `}
          {automaticTax ? "VAT is added at checkout where it applies. " : ""}
          Cancel anytime from the billing portal.
        </span>
      </div>
      <div>
        <Button variant="primary" disabled={busy} onClick={() => run(() => startCheckout(plan.interval))}>
          {trialDays > 0 ? "Start free trial" : "Subscribe"}
        </Button>
      </div>
    </SettingsCard>
  );
}

function EnabledBilling({ billing, standalone }: { billing: EnabledView; standalone: boolean }) {
  const sections = billingSections(billing);
  return (
    <>
      <CheckoutNotice notice={sections.checkoutNotice} standalone={standalone} />
      {sections.warning && <PaymentWarning message={sections.warning} />}
      {sections.showCurrentPlan && billing.subscription && <CurrentPlan subscription={billing.subscription} />}
      {sections.showPilotPlan && (
        <SettingsCard aria-label="Current plan" className="flex flex-col gap-2.5 p-5 md:p-6">
          <SectionLabel as="span">Current plan</SectionLabel>
          <span className="text-2xl font-semibold tracking-[-0.02em]">Pilot access</span>
          <span className="text-sm text-fc-ink-2">Your account is on the pilot list, so the whole workspace is included at no charge.</span>
        </SettingsCard>
      )}
      {sections.showSubscribe && (
        <Subscribe plans={billing.plans} trialDays={billing.trialDays} automaticTax={billing.automaticTax} returning={!!billing.subscription} />
      )}
      {standalone && sections.hasAccess && sections.checkoutNotice !== "subscribed" && (
        <div>
          <Button variant="primary" href={routes.library}>
            Open workspace
          </Button>
        </div>
      )}
    </>
  );
}

export default function BillingPanel({ billing, standalone = false }: { billing: BillingView; standalone?: boolean }) {
  if (billing.mode === "enabled") return <EnabledBilling billing={billing} standalone={standalone} />;
  return (
    <SettingsCard aria-labelledby="billing-heading" className="p-5 md:p-6">
      {billing.mode === "disabled" ? (
        <SectionHeader
          id="billing-heading"
          title="Billing is off"
          description="This deployment doesn't charge for access. Everyone who can sign in to the workspace has every feature."
        />
      ) : (
        <SectionHeader
          id="billing-heading"
          title="Billing is unavailable"
          description={`Billing can't be shown right now. Please try again later, or contact ${config.supportEmail}.`}
        />
      )}
    </SettingsCard>
  );
}
