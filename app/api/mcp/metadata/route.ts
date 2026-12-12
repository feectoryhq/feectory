import { NextResponse } from "next/server";
import { getMcpConfig } from "@/libs/mcp/config";
import { protectedResourceMetadata } from "@/libs/mcp/metadata";

export const dynamic = "force-dynamic";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" };

// Served at /.well-known/oauth-protected-resource and
// /.well-known/oauth-protected-resource/mcp through rewrites in next.config.js.
export function GET(): NextResponse {
  const result = getMcpConfig();
  if (!result.ok) return new NextResponse("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  return NextResponse.json(protectedResourceMetadata(result.config), {
    headers: { ...CORS, "cache-control": "public, max-age=3600" },
  });
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS });
}
