import type { NextRequest } from "next/server";
import { updateSession } from "@/libs/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Every path except Next.js build assets, the favicon, image files, the
    // Stripe webhook (which has no session and checks its own signature) and
    // the MCP endpoints, which use bearer tokens rather than the cookie session.
    "/((?!_next/static|_next/image|favicon.ico|api/billing/webhook|mcp$|mcp/|\\.well-known/|api/mcp/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
