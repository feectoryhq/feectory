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
