// Fixed options and helpers for the Projects screens. Project data itself
// lives in Supabase (see WorkspaceProvider).

import type { BriefFieldKey, Project, ProjectBrief, ReferenceUse } from "@/types/dashboard";

// How a reference feeds the project (the small tag under each reference).
export const REFERENCE_USES: ReferenceUse[] = ["Opener", "Tone", "Structure", "Pacing", "Format", "CTA", "Visuals"];

// Brief fields, in display order. Values are light markdown: **bold**,
// _italic_, [text](url), @[label](itemId) mentions, "- " bullets, "# " headings.
export const BRIEF_FIELDS: { key: BriefFieldKey; label: string; placeholder: string }[] = [
  { key: "goal", label: "Goal", placeholder: "What should this content achieve?" },
  { key: "audience", label: "Audience", placeholder: "Who is it for?" },
  { key: "hookAngle", label: "Hook angle", placeholder: "How does it open? Mention a reference with @ Reference." },
  { key: "cta", label: "CTA", placeholder: "What should people do next?" },
];

export const EMPTY_BRIEF: ProjectBrief = { goal: "", audience: "", hookAngle: "", cta: "", deliverables: "" };

// Colours for target apps the user types in.
export const APP_COLORS = ["#5B5BD6", "#2F4A47", "#6B4E46", "#3F4E63", "#5A4763", "#4F5D4A", "#6A5A3E"];

// Merge stored edits over the empty brief.
export function projectBrief(project: Pick<Project, "brief">): ProjectBrief {
  return { ...EMPTY_BRIEF, ...project.brief };
}

export function projectRefUses(project: Pick<Project, "refUses">): Record<string, ReferenceUse | ""> {
  return { ...project.refUses };
}
