import { NextResponse, type NextRequest } from "next/server";
import { hasMediaVariant, isMediaVariant, PUBLIC_MEDIA_VARIANTS } from "@/libs/catalog/media";
import { getCatalog, getCatalogProvider } from "@/libs/catalog/server";
import type { SignedMedia } from "@/libs/catalog/types";
import { hasPilotAccess } from "@/libs/pilot-access";
import { createClient } from "@/libs/supabase/server";

export const dynamic = "force-dynamic";

/** How long the browser may reuse a redirect, capped well inside the signed link's lifetime. */
const MAX_REDIRECT_AGE_SECONDS = 300;

function plain(status: number, message: string): NextResponse {
  return new NextResponse(message, { status, headers: { "cache-control": "no-store" } });
}

// Sends the browser to a short-lived signed link for one of an item's hosted
// media files. Thumbnails and posters are public (shared collections show
// them); video needs a signed-in pilot user.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string; variant: string }> }): Promise<NextResponse> {
  const { id, variant } = await params;
  if (!isMediaVariant(variant)) return plain(404, "Not found");

  const provider = getCatalogProvider();
  if (!provider.getMediaUrl) return plain(404, "Not found");

  const item = (await getCatalog()).items.find((i) => i.id === id);
  if (!item || !hasMediaVariant(item, variant)) return plain(404, "Not found");

  if (!PUBLIC_MEDIA_VARIANTS.includes(variant)) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !hasPilotAccess(user)) return plain(401, "Sign in to play this video");
  }

  let signed: SignedMedia | null;
  try {
    signed = await provider.getMediaUrl(id, variant);
  } catch (error) {
    console.error(error);
    return plain(502, "Media is unavailable right now");
  }
  if (!signed) return plain(404, "Not found");

  const secondsLeft = Math.floor((Date.parse(signed.expiresAt) - Date.now()) / 1000);
  const maxAge = Math.max(0, Math.min(MAX_REDIRECT_AGE_SECONDS, secondsLeft - 60));
  return NextResponse.redirect(signed.url, {
    status: 302,
    headers: { "cache-control": `private, max-age=${maxAge}`, "referrer-policy": "no-referrer" },
  });
}
