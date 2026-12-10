import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BillingConfigError,
  DEFAULT_WITHDRAWAL_CONSENT_TEXT,
  availableIntervals,
  isBillingEnabled,
  parseBillingConfig,
  parseInterval,
} from "@/libs/billing/config";
import { BILLING_ENV, billingConfig } from "../../helpers/billing";

function problems(env: Record<string, string | undefined>): string[] {
  try {
    parseBillingConfig({ ...BILLING_ENV, ...env });
  } catch (e) {
    assert.ok(e instanceof BillingConfigError);
    return e.problems;
  }
  assert.fail("expected a BillingConfigError");
}

test("billing is off without a Stripe secret key (self-hosted mode)", () => {
  assert.equal(isBillingEnabled({}), false);
  assert.equal(isBillingEnabled({ STRIPE_SECRET_KEY: "   " }), false);
  assert.deepEqual(parseBillingConfig({}), { enabled: false });
  // Other Stripe settings alone don't turn billing on.
  assert.deepEqual(parseBillingConfig({ ...BILLING_ENV, STRIPE_SECRET_KEY: "" }), { enabled: false });
});

test("reads a complete configuration with safe defaults", () => {
  const config = billingConfig();
  assert.equal(config.enabled, true);
  assert.deepEqual(config.prices, { monthly: "price_monthly", yearly: "price_yearly" });
  assert.equal(config.trialDays, 0);
  assert.equal(config.automaticTax, false);
  assert.equal(config.taxIdCollection, false);
  assert.equal(config.withdrawalConsent, true, "EU withdrawal consent is on unless turned off");
  assert.equal(config.withdrawalConsentText, DEFAULT_WITHDRAWAL_CONSENT_TEXT);
  assert.equal(config.allowPromotionCodes, false);
  assert.equal(config.portalConfigurationId, null);
  assert.equal(config.siteUrl, null);
});

test("reads trial length, tax flags, consent text, portal and site URL", () => {
  const config = billingConfig({
    STRIPE_TRIAL_DAYS: " 14 ",
    STRIPE_AUTOMATIC_TAX: "true",
    STRIPE_TAX_ID_COLLECTION: "yes",
    STRIPE_WITHDRAWAL_CONSENT: "off",
    STRIPE_WITHDRAWAL_CONSENT_TEXT: "Start now, please.",
    STRIPE_ALLOW_PROMOTION_CODES: "1",
    STRIPE_PORTAL_CONFIGURATION_ID: "bpc_123",
    SITE_URL: "https://app.example.com/some/path",
  });
  assert.equal(config.trialDays, 14);
  assert.equal(config.automaticTax, true);
  assert.equal(config.taxIdCollection, true);
  assert.equal(config.withdrawalConsent, false);
  assert.equal(config.withdrawalConsentText, "Start now, please.");
  assert.equal(config.allowPromotionCodes, true);
  assert.equal(config.portalConfigurationId, "bpc_123");
  assert.equal(config.siteUrl, "https://app.example.com");
});

test("accepts a single price", () => {
  const config = billingConfig({ STRIPE_PRICE_YEARLY: "" });
  assert.deepEqual(availableIntervals(config), ["monthly"]);
  assert.equal(parseInterval(config, "monthly"), "monthly");
  assert.equal(parseInterval(config, "yearly"), null, "no yearly price configured");
});

test("rejects unknown intervals", () => {
  const config = billingConfig();
  assert.deepEqual(availableIntervals(config), ["monthly", "yearly"]);
  assert.equal(parseInterval(config, "weekly"), null);
  assert.equal(parseInterval(config, 12), null);
  assert.equal(parseInterval(config, undefined), null);
});

test("lists every problem in an incomplete configuration", () => {
  const found = problems({
    STRIPE_SECRET_KEY: "pk_test_publishable",
    STRIPE_WEBHOOK_SECRET: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
    STRIPE_PRICE_MONTHLY: "",
    STRIPE_PRICE_YEARLY: "",
  });
  assert.equal(found.length, 4);
  assert.match(found.join("\n"), /STRIPE_SECRET_KEY/);
  assert.match(found.join("\n"), /STRIPE_WEBHOOK_SECRET is required/);
  assert.match(found.join("\n"), /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(found.join("\n"), /STRIPE_PRICE_MONTHLY, STRIPE_PRICE_YEARLY or both/);
});

test("rejects malformed ids, numbers, flags and URLs", () => {
  assert.match(problems({ STRIPE_WEBHOOK_SECRET: "secret" })[0], /whsec_/);
  assert.match(problems({ STRIPE_PRICE_MONTHLY: "prod_123" })[0], /STRIPE_PRICE_MONTHLY must be a Stripe Price id/);
  assert.match(problems({ STRIPE_TRIAL_DAYS: "7.5" })[0], /STRIPE_TRIAL_DAYS/);
  assert.match(problems({ STRIPE_TRIAL_DAYS: "-1" })[0], /STRIPE_TRIAL_DAYS/);
  assert.match(problems({ STRIPE_TRIAL_DAYS: "731" })[0], /STRIPE_TRIAL_DAYS/);
  assert.match(problems({ STRIPE_AUTOMATIC_TAX: "maybe" })[0], /STRIPE_AUTOMATIC_TAX must be true or false/);
  assert.match(problems({ STRIPE_PORTAL_CONFIGURATION_ID: "config_1" })[0], /bpc_/);
  assert.match(problems({ SITE_URL: "app.example.com" })[0], /SITE_URL/);
  assert.match(problems({ SITE_URL: "ftp://app.example.com" })[0], /SITE_URL/);
  assert.match(problems({ STRIPE_WITHDRAWAL_CONSENT_TEXT: "x".repeat(1201) })[0], /at most 1200/);
});

test("accepts restricted keys and live keys", () => {
  assert.equal(billingConfig({ STRIPE_SECRET_KEY: "rk_live_abc" }).secretKey, "rk_live_abc");
  assert.equal(billingConfig({ STRIPE_SECRET_KEY: "sk_live_abc" }).secretKey, "sk_live_abc");
});

test("the error message names the problems without echoing secret values", () => {
  try {
    parseBillingConfig({ ...BILLING_ENV, STRIPE_SECRET_KEY: "pk_test_SHOULD_NOT_LEAK" });
    assert.fail("expected an error");
  } catch (e) {
    assert.ok(e instanceof BillingConfigError);
    assert.doesNotMatch(e.message, /SHOULD_NOT_LEAK/);
  }
});
