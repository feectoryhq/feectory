// Billing settings, read from the environment. Billing is on only when
// STRIPE_SECRET_KEY is set; without it (the usual self-hosted setup) there is
// no paywall and access works exactly as before, through PILOT_EMAILS and
// ADMIN_EMAILS. Prices, trial length and tax handling all come from here, so
// nothing about pricing is hardcoded in the app.
//
// This file has no dependencies, so middleware can import it.

/** How often a plan is billed. */
export type BillingInterval = "monthly" | "yearly";

export const BILLING_INTERVALS: readonly BillingInterval[] = ["monthly", "yearly"];

/** The environment variables billing reads. */
export interface BillingEnv {
  [name: string]: string | undefined;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_MONTHLY?: string;
  STRIPE_PRICE_YEARLY?: string;
  STRIPE_TRIAL_DAYS?: string;
  STRIPE_AUTOMATIC_TAX?: string;
  STRIPE_TAX_ID_COLLECTION?: string;
  STRIPE_WITHDRAWAL_CONSENT?: string;
  STRIPE_WITHDRAWAL_CONSENT_TEXT?: string;
  STRIPE_ALLOW_PROMOTION_CODES?: string;
  STRIPE_PORTAL_CONFIGURATION_ID?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SITE_URL?: string;
}

export interface BillingConfig {
  enabled: true;
  secretKey: string;
  webhookSecret: string;
  /** Used by the webhook to write subscriptions; never sent to the browser. */
  serviceRoleKey: string;
  /** Stripe Price ids by interval. At least one is set. */
  prices: Partial<Record<BillingInterval, string>>;
  /** Free trial for a user's first subscription; 0 for none. */
  trialDays: number;
  /** Stripe Tax calculates and collects VAT (needs Stripe Tax set up in the dashboard). */
  automaticTax: boolean;
  /** Lets business customers enter a VAT number at checkout. */
  taxIdCollection: boolean;
  /** Asks for consent to start right away and waive the EU right of withdrawal. */
  withdrawalConsent: boolean;
  /** The consent text shown at checkout. */
  withdrawalConsentText: string;
  allowPromotionCodes: boolean;
  /** Customer Portal configuration to use instead of the dashboard default. */
  portalConfigurationId: string | null;
  /** Public base URL (no trailing slash) for Stripe redirects; null uses the request's origin. */
  siteUrl: string | null;
}

export type BillingSettings = { enabled: false } | BillingConfig;

export class BillingConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Billing is misconfigured: ${problems.join("; ")}`);
    this.name = "BillingConfigError";
  }
}

/** Stripe's limit for `trial_period_days`. */
export const MAX_TRIAL_DAYS = 730;

// Stripe shows this next to a required checkbox in Checkout. It covers the EU
// rule for digital services and content: a consumer who asks for immediate
// access, and acknowledges losing the 14-day right of withdrawal, can't
// withdraw once the service has started.
export const DEFAULT_WITHDRAWAL_CONSENT_TEXT =
  "I ask for my subscription to start immediately and acknowledge that I lose my right of withdrawal once access to the service has begun. I agree to the Terms of Service.";

/** The default consent text, linking the Terms of Service (Stripe renders Markdown links) when the site URL is known. */
export function defaultWithdrawalConsentText(siteUrl: string | null): string {
  return siteUrl ? DEFAULT_WITHDRAWAL_CONSENT_TEXT.replace("Terms of Service", `[Terms of Service](${siteUrl}/tos)`) : DEFAULT_WITHDRAWAL_CONSENT_TEXT;
}

/** Stripe's limit for custom text in Checkout. */
const MAX_CONSENT_TEXT = 1200;

const clean = (value: string | undefined): string => value?.trim() ?? "";

/** True when Stripe is configured. Cheap enough for middleware. */
export function isBillingEnabled(env: BillingEnv): boolean {
  return clean(env.STRIPE_SECRET_KEY) !== "";
}

function parseFlag(name: string, value: string | undefined, fallback: boolean, problems: string[]): boolean {
  const v = clean(value).toLowerCase();
  if (v === "") return fallback;
  if (["true", "1", "yes", "on"].includes(v)) return true;
  if (["false", "0", "no", "off"].includes(v)) return false;
  problems.push(`${name} must be true or false`);
  return fallback;
}

function parseSiteUrl(value: string | undefined, problems: string[]): string | null {
  const v = clean(value);
  if (!v) return null;
  try {
    const url = new URL(v);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("protocol");
    return url.origin;
  } catch {
    problems.push("SITE_URL must be a full URL such as https://example.com");
    return null;
  }
}

/**
 * Reads billing settings. Returns `{ enabled: false }` when Stripe isn't
 * configured, and throws a BillingConfigError listing every problem when it
 * is configured but incomplete, so a half-set-up deployment fails loudly
 * instead of charging people with the wrong settings.
 */
export function parseBillingConfig(env: BillingEnv): BillingSettings {
  if (!isBillingEnabled(env)) return { enabled: false };
  const problems: string[] = [];

  const secretKey = clean(env.STRIPE_SECRET_KEY);
  if (!/^(sk|rk)_(test|live)_/.test(secretKey)) problems.push("STRIPE_SECRET_KEY must be a secret (sk_) or restricted (rk_) key");

  const webhookSecret = clean(env.STRIPE_WEBHOOK_SECRET);
  if (!webhookSecret) problems.push("STRIPE_WEBHOOK_SECRET is required");
  else if (!webhookSecret.startsWith("whsec_")) problems.push("STRIPE_WEBHOOK_SECRET must start with whsec_");

  const serviceRoleKey = clean(env.SUPABASE_SERVICE_ROLE_KEY);
  if (!serviceRoleKey) problems.push("SUPABASE_SERVICE_ROLE_KEY is required so the webhook can save subscriptions");

  const prices: Partial<Record<BillingInterval, string>> = {};
  for (const [interval, name, value] of [
    ["monthly", "STRIPE_PRICE_MONTHLY", env.STRIPE_PRICE_MONTHLY],
    ["yearly", "STRIPE_PRICE_YEARLY", env.STRIPE_PRICE_YEARLY],
  ] as const) {
    const id = clean(value);
    if (!id) continue;
    if (!id.startsWith("price_")) problems.push(`${name} must be a Stripe Price id (price_…)`);
    else prices[interval] = id;
  }
  if (!clean(env.STRIPE_PRICE_MONTHLY) && !clean(env.STRIPE_PRICE_YEARLY)) {
    problems.push("Set STRIPE_PRICE_MONTHLY, STRIPE_PRICE_YEARLY or both");
  }

  let trialDays = 0;
  const trial = clean(env.STRIPE_TRIAL_DAYS);
  if (trial) {
    trialDays = Number(trial);
    if (!/^\d+$/.test(trial) || trialDays > MAX_TRIAL_DAYS) {
      problems.push(`STRIPE_TRIAL_DAYS must be a whole number from 0 to ${MAX_TRIAL_DAYS}`);
      trialDays = 0;
    }
  }

  const automaticTax = parseFlag("STRIPE_AUTOMATIC_TAX", env.STRIPE_AUTOMATIC_TAX, false, problems);
  const taxIdCollection = parseFlag("STRIPE_TAX_ID_COLLECTION", env.STRIPE_TAX_ID_COLLECTION, false, problems);
  const withdrawalConsent = parseFlag("STRIPE_WITHDRAWAL_CONSENT", env.STRIPE_WITHDRAWAL_CONSENT, true, problems);
  const allowPromotionCodes = parseFlag("STRIPE_ALLOW_PROMOTION_CODES", env.STRIPE_ALLOW_PROMOTION_CODES, false, problems);


  const portal = clean(env.STRIPE_PORTAL_CONFIGURATION_ID);
  if (portal && !portal.startsWith("bpc_")) problems.push("STRIPE_PORTAL_CONFIGURATION_ID must start with bpc_");

  const siteUrl = parseSiteUrl(env.SITE_URL, problems);

  const withdrawalConsentText = clean(env.STRIPE_WITHDRAWAL_CONSENT_TEXT) || defaultWithdrawalConsentText(siteUrl);
  if (withdrawalConsentText.length > MAX_CONSENT_TEXT) {
    problems.push(`STRIPE_WITHDRAWAL_CONSENT_TEXT must be at most ${MAX_CONSENT_TEXT} characters`);
  }

  if (problems.length) throw new BillingConfigError(problems);
  return {
    enabled: true,
    secretKey,
    webhookSecret,
    serviceRoleKey,
    prices,
    trialDays,
    automaticTax,
    taxIdCollection,
    withdrawalConsent,
    withdrawalConsentText,
    allowPromotionCodes,
    portalConfigurationId: portal || null,
    siteUrl,
  };
}

/** The intervals that have a price, in display order. */
export function availableIntervals(config: BillingConfig): BillingInterval[] {
  return BILLING_INTERVALS.filter((i) => config.prices[i]);
}

/** Reads a `{ interval }` value, accepting only intervals with a configured price. */
export function parseInterval(config: BillingConfig, value: unknown): BillingInterval | null {
  return typeof value === "string" && (BILLING_INTERVALS as readonly string[]).includes(value) && config.prices[value as BillingInterval]
    ? (value as BillingInterval)
    : null;
}
