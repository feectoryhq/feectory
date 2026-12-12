"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { DRAFT_KINDS, clock, countByKind, draftText, hookBody, relativeTime, scriptBody, slideshowBody, sourceLabel, type DraftKind, type ProjectDraft } from "@/libs/dashboard/drafts";
import { routes } from "@/libs/dashboard/routes";
import type { LibraryItem } from "@/types/dashboard";
import { Button, Field, Modal, PillTabs, Tag, inputClass } from "../ui";
import { CopyIcon, EditIcon, TrashIcon } from "../icons";
import { ActionMenu, ConfirmDialog } from "../collections/shared";
import SlideshowDraftViewer from "./SlideshowDraftViewer";
import { useProjectDrafts } from "./useProjectDrafts";

async function copyDraft(draft: ProjectDraft) {
  try {
    await navigator.clipboard.writeText(draftText(draft));
    toast.success("Draft copied");
  } catch {
    toast.error("Could not copy the draft");
  }
}

function RefChip({ item }: { item: LibraryItem | null }) {
  if (!item) return null;
  return (
    <Link href={routes.item(item.id)} className="inline-flex max-w-full items-center gap-1 truncate rounded-md bg-fc-chip px-2 py-0.5 text-[11px] font-medium text-fc-ink-3 no-underline hover:text-fc-ink">
      {item.app} · {item.hook}
    </Link>
  );
}

function HookDraft({ draft, getItem }: { draft: ProjectDraft; getItem: (id: string) => LibraryItem | null }) {
  const { hooks } = hookBody(draft.body);
  return (
    <ol className="m-0 flex list-decimal flex-col gap-2.5 pl-5 text-sm leading-[21px] text-fc-ink">
      {hooks.map((h, i) => (
        <li key={i} className="pl-1">
          <span>{h.text}</span>
          {(h.angle || h.referenceItemId) && (
            <span className="mt-1 flex flex-wrap items-center gap-1.5">
              {h.angle && <Tag className="h-[20px] text-[11px]">{h.angle}</Tag>}
              {h.referenceItemId && <RefChip item={getItem(h.referenceItemId)} />}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function ScriptDraft({ draft }: { draft: ProjectDraft }) {
  const b = scriptBody(draft.body);
  return (
    <div className="flex flex-col gap-3">
      {(b.format || b.durationSeconds !== undefined) && (
        <span className="text-xs text-fc-muted">{[b.format, b.durationSeconds !== undefined && `${b.durationSeconds} s`].filter(Boolean).join(" · ")}</span>
      )}
      <div className="-mx-1 overflow-x-auto px-1">
        <table className="w-full min-w-[560px] border-collapse text-left text-[13px] leading-5">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.06em] text-fc-muted">
              <th className="py-1.5 pr-3 font-semibold">Section</th>
              <th className="py-1.5 pr-3 font-semibold">Time</th>
              <th className="py-1.5 pr-3 font-semibold">Voiceover</th>
              <th className="py-1.5 pr-3 font-semibold">On screen</th>
              <th className="py-1.5 font-semibold">Visual</th>
            </tr>
          </thead>
          <tbody>
            {b.sections.map((s, i) => (
              <tr key={i} className="border-t border-fc-line-soft align-top">
                <td className="py-2 pr-3 font-semibold text-fc-accent-ink">{s.label}</td>
                <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-fc-muted">
                  {s.start !== undefined ? `${clock(s.start)}${s.end !== undefined ? `–${clock(s.end)}` : ""}` : "–"}
                </td>
                <td className="py-2 pr-3 text-fc-ink">{s.voiceover || "–"}</td>
                <td className="py-2 pr-3 text-fc-ink-2">{s.onScreenText || "–"}</td>
                <td className="py-2 text-fc-ink-3">{s.visual || "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {b.caption && (
        <p className="m-0 whitespace-pre-line text-[13px] leading-5 text-fc-ink-3">
          <span className="font-semibold text-fc-ink-2">Caption: </span>
          {b.caption}
        </p>
      )}
    </div>
  );
}

// Three fanned cards with the first slide on top, like the Slideshows grid.
function SlideshowCover({ draft, onOpen }: { draft: ProjectDraft; onOpen: () => void }) {
  const { slides, platform } = slideshowBody(draft.body);
  const card = "absolute left-1/2 top-1/2 w-[46%] rounded-lg";
  const bg = (i: number) => slides[Math.min(i, slides.length - 1)]?.bg || "#3B3F52";
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open slideshow draft “${draft.title || "Untitled"}”, ${slides.length} slides`}
      className="relative w-full max-w-[260px] overflow-hidden rounded-[10px] bg-[#F7F7F8] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
      style={{ aspectRatio: "1 / 1" }}
    >
      <span className={`${card} border border-white/40`} style={{ aspectRatio: "3 / 4", background: bg(2), transform: "translate(-50%, -50%) translateX(24px) rotate(6deg)" }} />
      <span className={`${card} border border-white/40`} style={{ aspectRatio: "3 / 4", background: bg(1), transform: "translate(-50%, -50%) translateX(12px) rotate(3deg)" }} />
      <span
        className={`${card} box-border flex flex-col justify-between border border-white/50 p-3 text-left`}
        style={{ aspectRatio: "3 / 4", background: bg(0), transform: "translate(-50%, -50%)" }}
      >
        <span className="text-[10px] font-semibold text-white/80">
          1 / {slides.length} · {platform}
        </span>
        <span className="line-clamp-4 text-[13px] font-bold leading-[17px] text-white">{slides[0]?.text}</span>
      </span>
    </button>
  );
}

function RenameDraft({ draft, onClose, onSave }: { draft: ProjectDraft; onClose: () => void; onSave: (title: string) => void }) {
  const [value, setValue] = useState(draft.title);
  return (
    <Modal open onClose={onClose} title="Rename draft" size="md">
      <form
        noValidate
        className="mt-2 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(value.trim());
        }}
      >
        <Field label="Title">
          <input type="text" value={value} onChange={(e) => setValue(e.target.value)} maxLength={120} className={inputClass} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface DraftCardProps {
  draft: ProjectDraft;
  getItem: (id: string) => LibraryItem | null;
  undone: boolean;
  onRename: () => void;
  onDelete: () => void;
  onUndo: () => void;
  onOpen: () => void;
}

function DraftCard({ draft, getItem, undone, onRename, onDelete, onUndo, onOpen }: DraftCardProps) {
  const kindLabel = DRAFT_KINDS.find((k) => k.kind === draft.kind)?.label.replace(/s$/, "") || "Draft";
  return (
    <article id={`draft-${draft.id}`} aria-label={draft.title || `${kindLabel} draft`} className="flex flex-col gap-3.5 rounded-xl border border-fc-line bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="m-0 truncate text-[15px] font-semibold">{draft.title || `Untitled ${kindLabel.toLowerCase()}`}</h3>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-fc-muted">
            <Tag tone={draft.source === "mcp" ? "accent" : "neutral"} className="h-[20px] text-[11px]">
              {sourceLabel(draft)}
            </Tag>
            <span>{kindLabel}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={draft.updatedAt}>{relativeTime(draft.updatedAt)}</time>
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {draft.hasPrevious && (
            <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[13px]" onClick={onUndo}>
              {undone ? "Redo" : "Undo last change"}
            </Button>
          )}
          <Button size="sm" variant="ghost" className="h-8 px-2.5 text-[13px]" aria-label={`Copy “${draft.title || kindLabel}”`} onClick={() => copyDraft(draft)}>
            <CopyIcon size={14} className="text-fc-muted" />
            Copy
          </Button>
          <ActionMenu
            label={`More actions for “${draft.title || kindLabel}”`}
            items={[
              { label: "Rename", icon: <EditIcon size={16} className="text-fc-muted" />, onSelect: onRename },
              { label: "Delete draft", icon: <TrashIcon size={16} />, danger: true, onSelect: onDelete },
            ]}
          />
        </div>
      </div>
      {draft.kind === "hook" && <HookDraft draft={draft} getItem={getItem} />}
      {draft.kind === "script" && <ScriptDraft draft={draft} />}
      {draft.kind === "slideshow" && <SlideshowCover draft={draft} onOpen={onOpen} />}
    </article>
  );
}

type Dialog = { type: "rename" | "delete" | "view"; draft: ProjectDraft } | null;

// Drafts an assistant saved to this project through MCP. Read-only here
// apart from rename, delete and undoing a replacement.
export default function ProjectDrafts({ projectId, getItem }: { projectId: string; getItem: (id: string) => LibraryItem | null }) {
  const { drafts, loaded, rename, remove, undo } = useProjectDrafts(projectId);
  const [kind, setKind] = useState<DraftKind>("hook");
  const [dialog, setDialog] = useState<Dialog>(null);
  // Drafts undone in this visit show "Redo" until the page reloads.
  const [undone, setUndone] = useState<Set<string>>(() => new Set());
  const counts = countByKind(drafts);
  const shown = drafts.filter((d) => d.kind === kind);
  const close = () => setDialog(null);

  const toggleUndo = async (id: string) => {
    if (!(await undo(id))) return;
    setUndone((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section id="drafts" aria-labelledby="project-drafts" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-fc-line bg-fc-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h2 id="project-drafts" className="m-0 text-base font-semibold">
            Drafts
          </h2>
          <span className="text-[13px] text-fc-muted">{drafts.length}</span>
        </div>
        <PillTabs label="Draft type" value={kind} onChange={setKind} options={DRAFT_KINDS.map((k) => ({ value: k.kind, label: k.label, count: counts[k.kind] }))} />
      </div>
      {!loaded ? (
        <div aria-busy="true" className="h-24 animate-pulse rounded-xl bg-fc-skel" />
      ) : shown.length === 0 ? (
        <p className="m-0 text-sm text-fc-muted">
          {drafts.length === 0 ? "Drafts your assistant saves appear here." : `No ${DRAFT_KINDS.find((k) => k.kind === kind)?.plural} yet.`}{" "}
          {drafts.length === 0 && (
            <Link href={routes.settingsConnections} className="text-fc-accent">
              Connect an assistant
            </Link>
          )}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {shown.map((d) => (
            <DraftCard
              key={d.id}
              draft={d}
              getItem={getItem}
              undone={undone.has(d.id)}
              onRename={() => setDialog({ type: "rename", draft: d })}
              onDelete={() => setDialog({ type: "delete", draft: d })}
              onUndo={() => toggleUndo(d.id)}
              onOpen={() => setDialog({ type: "view", draft: d })}
            />
          ))}
        </div>
      )}

      {dialog?.type === "rename" && (
        <RenameDraft
          draft={dialog.draft}
          onClose={close}
          onSave={(title) => {
            rename(dialog.draft.id, title);
            close();
          }}
        />
      )}
      <ConfirmDialog
        open={dialog?.type === "delete"}
        onClose={close}
        onConfirm={() => {
          if (dialog) remove(dialog.draft.id);
          close();
        }}
        title={`Delete “${dialog?.draft.title || "this draft"}”?`}
        description="The draft is removed from this project. Your assistant can't bring it back."
      />
      {dialog?.type === "view" && <SlideshowDraftViewer title={dialog.draft.title} body={slideshowBody(dialog.draft.body)} onClose={close} />}
    </section>
  );
}
