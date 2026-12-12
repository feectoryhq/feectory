// Settings → Connections: how to add Feectory's MCP server to each assistant,
// and usage per connected client. Steps are data so they are easy to update
// as assistants change their settings screens.

export interface SetupStep {
  text: string;
  /** A command or config to copy. */
  code?: string;
}

export interface AssistantSetup {
  id: string;
  name: string;
  /** Company behind the assistant. */
  by: string;
  /** Two-letter monogram for the tile. */
  mono: string;
  tileBg: string;
  tileFg: string;
  steps: SetupStep[];
  note?: string;
}

const APPROVE = "A Feectory page opens: check the name and address, then choose Approve.";

/** Setup steps for each supported assistant, with the server URL filled in. */
export function assistantSetups(url: string): AssistantSetup[] {
  return [
    {
      id: "claude",
      name: "Claude",
      by: "Anthropic · web and desktop",
      mono: "Cl",
      tileBg: "#F4EFE8",
      tileFg: "#7A4A2A",
      steps: [
        { text: "In Claude, open Settings → Connectors and choose Add custom connector." },
        { text: "Name it Feectory and paste the server URL.", code: url },
        { text: "Choose Connect. " + APPROVE },
        { text: "In a chat, turn Feectory on from the tools menu." },
      ],
      note: "On Team and Enterprise plans an owner may need to add the connector first.",
    },
    {
      id: "claude-code",
      name: "Claude Code",
      by: "Anthropic · terminal",
      mono: "CC",
      tileBg: "#F4EFE8",
      tileFg: "#7A4A2A",
      steps: [
        { text: "Add the server:", code: `claude mcp add --transport http feectory ${url}` },
        { text: "Start Claude Code, run /mcp, pick feectory and choose Authenticate. " + APPROVE },
      ],
    },
    {
      id: "chatgpt",
      name: "ChatGPT",
      by: "OpenAI",
      mono: "GP",
      tileBg: "#EEF1F4",
      tileFg: "#2C3440",
      steps: [
        { text: "In ChatGPT, open Settings → Apps & Connectors. Turn on developer mode under Advanced settings if your plan requires it." },
        { text: "Create a connector named Feectory with this URL and OAuth authentication.", code: url },
        { text: "Connect. " + APPROVE },
      ],
      note: "ChatGPT asks before running tools that save to Feectory.",
    },
    {
      id: "codex",
      name: "Codex",
      by: "OpenAI · CLI and IDE",
      mono: "Cx",
      tileBg: "#EEF1F4",
      tileFg: "#2C3440",
      steps: [
        { text: "Add the server:", code: `codex mcp add feectory --url ${url}` },
        { text: "Sign in:", code: "codex mcp login feectory" },
        { text: APPROVE },
      ],
      note: `Or add it to ~/.codex/config.toml: [mcp_servers.feectory] url = "${url}"`,
    },
    {
      id: "gemini",
      name: "Gemini CLI",
      by: "Google",
      mono: "Ge",
      tileBg: "#EAF1FD",
      tileFg: "#1A4DA1",
      steps: [
        { text: "Add Feectory to ~/.gemini/settings.json:", code: JSON.stringify({ mcpServers: { feectory: { httpUrl: url } } }, null, 2) },
        { text: "Start Gemini CLI and sign in:", code: "/mcp auth feectory" },
        { text: APPROVE },
      ],
    },
  ];
}

// Usage -------------------------------------------------------------------------------

export type UsageClass = "read" | "detail" | "media" | "write";

export const USAGE_LABELS: Record<UsageClass, string> = {
  read: "Searches and lists",
  detail: "Item details",
  media: "Video links",
  write: "Saves",
};

export interface UsageRow {
  client_id: string;
  class: UsageClass;
  day: string;
  count: number;
  last_used_at: string;
}

export interface ClientUsage {
  callsToday: number;
  lastUsedAt: string | null;
}

/** Today's date in UTC (YYYY-MM-DD), the day quotas count in. */
export function utcDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Calls today and last use per client, and today's totals per class across clients. */
export function summarizeUsage(rows: readonly UsageRow[], today: string): { clients: Record<string, ClientUsage>; totals: Record<UsageClass, number> } {
  const clients: Record<string, ClientUsage> = {};
  const totals: Record<UsageClass, number> = { read: 0, detail: 0, media: 0, write: 0 };
  for (const r of rows) {
    const c = (clients[r.client_id] ??= { callsToday: 0, lastUsedAt: null });
    if (!c.lastUsedAt || r.last_used_at > c.lastUsedAt) c.lastUsedAt = r.last_used_at;
    if (r.day !== today) continue;
    // A call counted in two classes (an item with its video) is still one call.
    if (r.class !== "media") c.callsToday += r.count;
    if (r.class in totals) totals[r.class] += r.count;
  }
  return { clients, totals };
}

/** "Last used 2 h ago · 41 calls today", or "Not used yet". */
export function usageLine(usage: ClientUsage | undefined, now: number = Date.now()): string {
  if (!usage?.lastUsedAt) return "Not used yet";
  const minutes = Math.max(0, Math.round((now - new Date(usage.lastUsedAt).getTime()) / 60_000));
  const ago =
    minutes < 1 ? "just now" : minutes < 60 ? `${minutes} min ago` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} d ago`;
  const calls = usage.callsToday ? ` · ${usage.callsToday} ${usage.callsToday === 1 ? "call" : "calls"} today` : "";
  return `Last used ${ago}${calls}`;
}
