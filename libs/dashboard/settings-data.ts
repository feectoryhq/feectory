// Settings navigation, and sample data for the connections screen taken from
// the design handoff. Billing data comes from Stripe (libs/billing).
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
