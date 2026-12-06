// Turns a post's link into the player link the app embeds, for the platforms
// the app allows (libs/catalog/media.ts EMBED_HOSTS). Returns null when the
// link isn't one we know how to embed.

export function embedUrlFromSource(source: string): string | null {
  let url: URL;
  try {
    url = new URL(source.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = url.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(parts[0] ?? "") ? parts[1] : undefined);
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "youtu.be") {
    const id = parts[0];
    return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (host === "tiktok.com") {
    const at = parts.indexOf("video");
    const id = at >= 0 ? parts[at + 1] : undefined;
    return id && /^\d{5,25}$/.test(id) ? `https://www.tiktok.com/embed/v2/${id}` : null;
  }
  if (host === "instagram.com") {
    const kind = parts[0];
    const code = parts[1];
    return (kind === "p" || kind === "reel" || kind === "tv") && code && /^[\w-]{5,40}$/.test(code)
      ? `https://www.instagram.com/${kind}/${code}/embed`
      : null;
  }
  if (host === "vimeo.com") {
    const id = parts.find((p) => /^\d{5,15}$/.test(p));
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }
  if (host === "facebook.com") {
    return parts.includes("videos") || parts[0] === "reel" || parts[0] === "watch"
      ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(`https://www.facebook.com${url.pathname}${url.search}`)}`
      : null;
  }
  return null;
}

/** "lumen-i-stopped-scrolling-at-2am": a readable ID from the app and the hook. */
export function suggestItemId(appSlug: string, hook: string): string {
  const words = hook
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 6);
  const id = [appSlug, ...words].join("-").slice(0, 80).replace(/-+$/, "");
  return id || appSlug;
}

/** "0:24" from seconds. */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
