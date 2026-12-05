// Media helpers shared by the server and the browser. Hosted files are always
// requested through this app's /api/media route, which checks access and then
// redirects to a short-lived signed link from the catalog source.

import type { ItemMedia, LibraryItem, MediaVariant } from "@/types/dashboard";

export const MEDIA_VARIANTS: readonly MediaVariant[] = ["video", "thumb", "poster"];

/** Variants anyone may load, so shared collections can show thumbnails. Video needs a signed-in pilot user. */
export const PUBLIC_MEDIA_VARIANTS: readonly MediaVariant[] = ["thumb", "poster"];

export function isMediaVariant(value: string): value is MediaVariant {
  return (MEDIA_VARIANTS as readonly string[]).includes(value);
}

export function mediaPath(itemId: string, variant: MediaVariant): string {
  return `/api/media/${encodeURIComponent(itemId)}/${variant}`;
}

export function hasMediaVariant(item: Pick<LibraryItem, "media">, variant: MediaVariant): boolean {
  return item.media?.type === "hosted" && item.media.variants.includes(variant);
}

/** Platform players the app will embed. Anything else is dropped. */
const EMBED_HOSTS = [
  "www.youtube.com",
  "www.youtube-nocookie.com",
  "www.tiktok.com",
  "www.instagram.com",
  "www.facebook.com",
  "player.vimeo.com",
];

export function isAllowedEmbedUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && EMBED_HOSTS.includes(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Keeps media the app knows how to show; anything malformed becomes "no media". */
export function sanitizeMedia(media: unknown): ItemMedia | undefined {
  if (!media || typeof media !== "object") return undefined;
  const m = media as Record<string, unknown>;
  if (m.type === "embed") {
    return typeof m.embedUrl === "string" && isAllowedEmbedUrl(m.embedUrl) ? { type: "embed", embedUrl: m.embedUrl } : undefined;
  }
  if (m.type === "hosted" && Array.isArray(m.variants)) {
    const variants = m.variants.filter((v): v is MediaVariant => typeof v === "string" && isMediaVariant(v));
    if (!variants.includes("video")) return undefined;
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    return { type: "hosted", variants, width: num(m.width), height: num(m.height), durationSeconds: num(m.durationSeconds) };
  }
  return undefined;
}
