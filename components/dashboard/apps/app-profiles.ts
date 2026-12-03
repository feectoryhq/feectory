// Fills the gaps in an app's curated notes for the App page and the Ad page
// header: platform counts are derived from the app's items when the notes
// don't give them.

import type { AppNotes, AppProfile, LibraryItem, TrackedApp } from "@/types/dashboard";

export function getAppProfile(app: TrackedApp | null, items: LibraryItem[] = [], notes: AppNotes = {}): AppProfile {
  let platforms = notes.platforms;
  if (!platforms) {
    const seen: Record<string, number> = {};
    items.forEach((i) => (seen[i.platform] = (seen[i.platform] || 0) + 1));
    const total = app ? app.counts.ads + app.counts.organic + app.counts.slideshows : 0;
    const sum = Object.values(seen).reduce((a, b) => a + b, 0) || 1;
    platforms = Object.entries(seen)
      .map(([name, n]) => ({ name, count: Math.max(1, Math.round((n / sum) * total)) }))
      .sort((a, b) => b.count - a.count);
  }
  return {
    kind: notes.kind || app?.category?.split(" · ")[1] || "App",
    stores: notes.stores || ["iOS", "Android"],
    patterns: notes.patterns || [],
    platforms,
  };
}
