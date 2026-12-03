// Sample data for the settings screens, taken from the design handoff.
// Billing is not wired up yet: prices stay as the [PRICE] placeholder and
// every plan or payment action only explains that billing is coming soon.
import { routes } from "./routes";

export type SettingsSection = "profile" | "billing" | "connections";

export interface SettingsNavItem {
  id: SettingsSection;
  label: string;
  href: string;
}

export interface SettingsNavGroup {
  group: string;
  items: SettingsNavItem[];
}

// Settings sub-navigation. Notifications and Team from the design have no
// route yet, so they are left out until they exist.
export const SETTINGS_NAV: SettingsNavGroup[] = [
  { group: "Account", items: [{ id: "profile", label: "Profile", href: routes.settingsProfile }] },
  {
    group: "Workspace",
    items: [
      { id: "billing", label: "Subscription & billing", href: routes.settings },
      { id: "connections", label: "Connections", href: routes.settingsConnections },
    ],
  },
];

export const SETTINGS_LABELS: Record<string, string> = Object.fromEntries(SETTINGS_NAV.flatMap((g) => g.items).map((i) => [i.id, i.label]));

/* ---------- Subscription ---------- */

export const PRICE_PLACEHOLDER = "[PRICE]";

export const CURRENT_PLAN = {
  name: "Pro",
  status: "Active",
  summary: `${PRICE_PLACEHOLDER} per month · billed monthly · renews Dec 26, 2026`,
};

export interface UsageStat {
  label: string;
  value: string;
  /** 0–100. */
  pct: number;
}

export type BillingPeriod = "monthly" | "yearly";

export interface BillingPeriodOption {
  value: BillingPeriod;
  label: string;
  /** Price suffix, e.g. "per month". */
  per: string;
}

export interface Plan {
  id: string;
  name: string;
  desc: string;
  features: string[];
  cta: string;
  current?: boolean;
  highlight?: boolean;
}

export interface Invoice {
  id: string;
  date: string;
}

export const USAGE: UsageStat[] = [
  { label: "Saved items", value: "1,240 of 5,000", pct: 25 },
  { label: "AI hook renders this month", value: "38 of 100", pct: 38 },
  { label: "Seats", value: "3 of 5", pct: 60 },
];

export const BILLING_PERIODS: BillingPeriodOption[] = [
  { value: "monthly", label: "Monthly", per: "per month" },
  { value: "yearly", label: "Yearly", per: "per year" },
];

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    desc: "For solo founders studying a few apps.",
    features: ["500 saved items", "10 collections", "20 AI hook renders a month"],
    cta: "Downgrade",
  },
  {
    id: "pro",
    name: "Pro",
    desc: "For small teams making content every week.",
    features: ["5,000 saved items", "Unlimited collections", "100 AI hook renders a month", "Claude and Codex connections"],
    current: true,
    cta: "Current plan",
  },
  {
    id: "team",
    name: "Team",
    desc: "For agencies running several clients.",
    features: ["Unlimited saved items", "Client workspaces", "500 AI hook renders a month", "Priority support"],
    cta: "Upgrade",
    highlight: true,
  },
];

export const PAYMENT_METHOD = { label: "Card ending 4242", expires: "Expires 08/28" };

export const INVOICES: Invoice[] = [
  { id: "inv-2026-11", date: "Nov 26, 2026" },
  { id: "inv-2026-10", date: "Oct 26, 2026" },
  { id: "inv-2026-09", date: "Sep 26, 2026" },
];

/* ---------- Connections ---------- */

export const MCP_SERVER_URL = "[YOUR MCP SERVER URL]";

export interface AiAssistant {
  id: string;
  name: string;
  /** Company behind the assistant. */
  by: string;
  /** Two-letter monogram for the tile. */
  mono: string;
  tileBg: string;
  tileFg: string;
  desc: string;
  /** Masked API key. */
  key: string;
  usedFor: string;
  connected: boolean;
}

export interface ContentSource {
  id: string;
  mono: string;
  name: string;
  desc: string;
  on: boolean;
}

export interface WorkspaceTool {
  id: string;
  mono: string;
  name: string;
  desc: string;
}

// Keys are masked sample values for the layout only; no real keys live here.
export const AI_ASSISTANTS: AiAssistant[] = [
  {
    id: "claude",
    name: "Claude",
    by: "Anthropic",
    mono: "Cl",
    tileBg: "#F4EFE8",
    tileFg: "#7A4A2A",
    desc: "Writes “why it works” notes, breaks videos into timelines and drafts briefs from your references.",
    key: "sk-ant-••••••3f9a",
    usedFor: "Analysis, briefs",
    connected: true,
  },
  {
    id: "codex",
    name: "Codex",
    by: "OpenAI",
    mono: "Cx",
    tileBg: "#EEF1F4",
    tileFg: "#2C3440",
    desc: "Generates scripts, caption variations and on-screen text for hooks and slideshows.",
    key: "sk-••••••81c2",
    usedFor: "Scripts, captions",
    connected: false,
  },
];

export const CONTENT_SOURCES: ContentSource[] = [
  { id: "tiktok", mono: "TT", name: "TikTok", desc: "Ads and organic posts", on: true },
  { id: "instagram", mono: "IG", name: "Instagram", desc: "Reels, carousels and ads", on: true },
  { id: "meta", mono: "M", name: "Meta Ad Library", desc: "Active ads by advertiser", on: true },
  { id: "youtube", mono: "YT", name: "YouTube Shorts", desc: "Organic Shorts", on: false },
];

export const WORKSPACE_TOOLS: WorkspaceTool[] = [
  { id: "slack", mono: "Sl", name: "Slack", desc: "Share collections to a channel" },
  { id: "drive", mono: "GD", name: "Google Drive", desc: "Import assets into projects" },
  { id: "notion", mono: "N", name: "Notion", desc: "Export briefs as pages" },
];
