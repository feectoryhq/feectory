// Fixed values the workspace UI uses. These aren't catalog content: they stay
// the same whatever catalog is connected.

import type { ItemKind, Platform, ProjectStatus, SlideshowPlatform } from "@/types/dashboard";

export const PLATFORMS: Platform[] = ["TikTok", "Instagram", "Meta", "YouTube"];
export const KINDS: ItemKind[] = ["Ad", "Organic"];

export const PROJECT_STATUSES: ProjectStatus[] = ["Idea", "In progress", "Published"];

export const STATUS_STYLES: Record<ProjectStatus, { bg: string; fg: string; dot: string }> = {
  Idea: { bg: "#F1F1F4", fg: "#3A3A44", dot: "#8A8A96" },
  "In progress": { bg: "#FFF4E0", fg: "#7A4A00", dot: "#D98E04" },
  Published: { bg: "#E6F6EC", fg: "#1D6B3C", dot: "#2E9E5B" },
};

export const SLIDESHOW_PLATFORMS: Array<"All" | SlideshowPlatform> = ["All", "TikTok", "Instagram"];

export const HOOK_MOODS = ["All", "Excited", "Calm", "Surprised", "Skeptical"];

export const HOOK_LANGUAGES: { value: string; label: string }[] = [
  { value: "EN", label: "English" },
  { value: "ES", label: "Spanish" },
  { value: "FR", label: "French" },
];
