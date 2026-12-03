"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { BILLING_PERIODS, CURRENT_PLAN, INVOICES, PAYMENT_METHOD, PLANS, PRICE_PLACEHOLDER, USAGE } from "@/libs/dashboard/settings-data";
import type { BillingPeriod, Plan } from "@/libs/dashboard/settings-data";
import { Button, SectionLabel, cx } from "../ui";
import { CheckIcon } from "../icons";
import SettingsFrame from "./SettingsFrame";
import { CardOutlineIcon, SectionHeader, SettingsCard, StatePill, UsageBar, comingSoon } from "./parts";

// Billing is not connected yet: every plan or payment action shows this note
// instead of opening checkout.
const BILLING_SOON = "Billing is coming soon. No changes were made to your plan.";

function PeriodToggle({ value, onChange }: { value: BillingPeriod; onChange: (value: BillingPeriod) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
    const next = (index + dir + BILLING_PERIODS.length) % BILLING_PERIODS.length;
    onChange(BILLING_PERIODS[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex gap-1 rounded-full bg-fc-chip p-1">
      {BILLING_PERIODS.map((p, i) => {
        const on = p.value === value;
        return (
          <button
            key={p.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(p.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              "h-8 rounded-full border px-3.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent",
              on ? "border-fc-field bg-white text-fc-ink" : "border-transparent bg-transparent text-[#5F5F6B] hover:text-fc-ink"
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

function CurrentPlan() {
  return (
    <SettingsCard aria-label="Current plan" className="flex flex-wrap items-start justify-between gap-6 p-5 md:p-6">
      <div className="flex flex-col gap-2.5">
        <SectionLabel as="span">Current plan</SectionLabel>
        <div className="flex items-center gap-2.5">
          <span className="text-2xl font-semibold tracking-[-0.02em]">{CURRENT_PLAN.name}</span>
          <StatePill>{CURRENT_PLAN.status}</StatePill>
        </div>
        <span className="text-sm text-fc-ink-2">{CURRENT_PLAN.summary}</span>
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" className="text-fc-ink-3" onClick={() => comingSoon(BILLING_SOON)}>
          Cancel plan
        </Button>
        <Button variant="primary" onClick={() => comingSoon(BILLING_SOON)}>
          Change plan
        </Button>
      </div>
      <div className="grid basis-full grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-4 border-t border-fc-line-soft pt-5">
        {USAGE.map((u) => (
          <UsageBar key={u.label} {...u} />
        ))}
      </div>
    </SettingsCard>
  );
}

function PlanCard({ plan, per }: { plan: Plan; per: string }) {
  return (
    <div
      className={cx(
        "flex flex-col gap-3.5 rounded-2xl border bg-white p-5",
        plan.current ? "border-fc-accent shadow-fc-focus" : "border-fc-line"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-base font-semibold">{plan.name}</h3>
        {plan.current && (
          <StatePill tone="accent" small>
            Current
          </StatePill>
        )}
      </div>
      <span className="text-sm text-fc-ink-2">
        {PRICE_PLACEHOLDER} {per}
      </span>
      <span className="text-[13px] leading-[19px] text-fc-muted">{plan.desc}</span>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px] text-fc-ink-2">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2">
            <CheckIcon size={16} className="shrink-0 text-fc-accent" />
            {f}
          </li>
        ))}
      </ul>
      {plan.current ? (
        <Button size="md" disabled className="mt-auto h-[38px] w-full disabled:text-fc-muted">
          {plan.cta}
        </Button>
      ) : (
        <Button
          variant={plan.highlight ? "primary" : "secondary"}
          className="mt-auto h-[38px] w-full"
          aria-label={`${plan.cta} to ${plan.name}`}
          onClick={() => comingSoon(BILLING_SOON)}
        >
          {plan.cta}
        </Button>
      )}
    </div>
  );
}

function Plans() {
  const [period, setPeriod] = useState<BillingPeriod>("monthly");
  const per = BILLING_PERIODS.find((p) => p.value === period)!.per;
  return (
    <section aria-labelledby="plans-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="plans-heading" className="m-0 text-[17px] font-semibold">
          Plans
        </h2>
        <PeriodToggle value={period} onChange={setPeriod} />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-4">
        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} per={per} />
        ))}
      </div>
    </section>
  );
}

function PaymentAndInvoices() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
      <SettingsCard aria-labelledby="payment-heading" className="flex flex-col gap-3.5 p-5">
        <SectionHeader id="payment-heading" title="Payment method" size="sm" />
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="inline-flex h-[30px] w-11 shrink-0 items-center justify-center rounded-md border border-fc-field bg-fc-panel text-fc-ink-3">
            <CardOutlineIcon />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium">{PAYMENT_METHOD.label}</span>
            <span className="text-xs text-fc-muted">{PAYMENT_METHOD.expires}</span>
          </span>
          <Button size="sm" className="h-[34px] rounded-[9px]" aria-label="Update payment method" onClick={() => comingSoon(BILLING_SOON)}>
            Update
          </Button>
        </div>
        <span className="text-[13px] text-fc-muted">Invoices go to the billing email set by the workspace owner.</span>
      </SettingsCard>
      <SettingsCard aria-labelledby="invoices-heading" className="flex flex-col gap-1.5 p-5">
        <SectionHeader id="invoices-heading" title="Invoices" size="sm" className="mb-1.5" />
        <ul className="m-0 flex list-none flex-col p-0">
          {INVOICES.map((v) => (
            <li key={v.id} className="flex items-center gap-3 border-b border-fc-line-soft py-2 text-sm last:border-b-0">
              <span className="flex-1">{v.date}</span>
              <StatePill dot={false} small>
                Paid
              </StatePill>
              <button
                type="button"
                aria-label={`Download invoice PDF for ${v.date}`}
                onClick={() => comingSoon("Invoice downloads are coming soon.")}
                className="rounded text-[13px] font-medium text-fc-accent hover:text-fc-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent"
              >
                PDF
              </button>
            </li>
          ))}
        </ul>
      </SettingsCard>
    </div>
  );
}

export default function SubscriptionView() {
  return (
    <SettingsFrame section="billing">
      <CurrentPlan />
      <Plans />
      <PaymentAndInvoices />
    </SettingsFrame>
  );
}
