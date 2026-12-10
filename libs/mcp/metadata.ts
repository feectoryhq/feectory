// OAuth 2.0 Protected Resource Metadata (RFC 9728) for /mcp. Clients read it
// to find the authorization server: Supabase Auth's OAuth 2.1 server.

import { routes } from "@/libs/dashboard/routes";
import type { McpConfig } from "./config";

export function protectedResourceMetadata(config: McpConfig) {
  return {
    resource: config.resource,
    authorization_servers: [config.issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: ["email"],
    resource_name: "Feectory",
    resource_documentation: `${config.siteUrl}${routes.settingsConnections}`,
  };
}
