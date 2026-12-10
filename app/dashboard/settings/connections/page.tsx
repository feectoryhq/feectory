import type { Metadata } from "next";
import ConnectionsView, { type McpSetup } from "@/components/dashboard/settings/ConnectionsView";
import { getMcpConfig } from "@/libs/mcp/config";
import { resolveLimits } from "@/libs/mcp/limits";

export const metadata: Metadata = { title: "Connections · Settings · Feectory" };

// Reads the MCP settings at request time, so a deployment's own SITE_URL and
// limits show up without rebuilding.
export const dynamic = "force-dynamic";

export default function SettingsConnectionsPage() {
  const result = getMcpConfig();
  const mcp: McpSetup = result.ok ? { url: result.config.resource, limits: resolveLimits(process.env).perDay } : { url: null, missing: result.missing };
  return <ConnectionsView mcp={mcp} />;
}
