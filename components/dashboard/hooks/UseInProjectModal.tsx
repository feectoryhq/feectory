"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import type { Project } from "@/types/dashboard";
import { routes } from "@/libs/dashboard/routes";
import { useWorkspace } from "../WorkspaceProvider";
import { Button, Modal, StatusPill, Tag, cx, inputClass } from "../ui";
import { CheckIcon, CloseIcon, PlusIcon } from "../icons";

const NEW = "__new__";

/** Project arrays a reference id can be added to. */
export type ProjectRefField = "refIds" | "hookIds" | "slideshowIds";

/** The project a reference was just saved to. */
export interface SavedProject {
  id: string;
  name: string;
}

interface UseInProjectModalProps {
  open: boolean;
  onClose: () => void;
  field: ProjectRefField;
  refId: string;
  title?: ReactNode;
  description?: ReactNode;
  defaultName?: string;
  onSaved?: (saved: SavedProject) => void;
}

// Pick one of the user's projects (or start a new one) and attach a reference
// to it. `field` is the project array the id goes into, e.g. "hookIds".
export default function UseInProjectModal({
  open,
  onClose,
  field,
  refId,
  title = "Save to project",
  description,
  defaultName = "",
  onSaved,
}: UseInProjectModalProps) {
  const { projects, createProject, updateProject } = useWorkspace();
  const nameId = useId();
  const [choice, setChoice] = useState<string | null>(null);
  const [name, setName] = useState(defaultName);

  // Reset the choice each time the modal opens.
  useEffect(() => {
    if (!open) return;
    const firstFree = projects.find((p) => !(p[field] || []).includes(refId));
    setChoice(firstFree ? firstFree.id : projects.length ? projects[0].id : NEW);
    setName(defaultName);
    // Only when opening; later project edits should not move the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function save(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (choice === NEW) {
      const projectName = name.trim() || "Untitled project";
      const id = createProject({ name: projectName, extra: { [field]: [refId] } });
      onSaved?.({ id, name: projectName });
    } else {
      const project = projects.find((p) => p.id === choice);
      if (!project) return;
      const current = project[field] || [];
      updateProject(project.id, { [field]: [refId, ...current.filter((x) => x !== refId)] });
      onSaved?.({ id: project.id, name: project.name });
    }
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form={`${nameId}-form`} disabled={choice === NEW && !name.trim()}>
            {choice === NEW ? "Create and save" : "Save"}
          </Button>
        </>
      }
    >
      <form id={`${nameId}-form`} onSubmit={save} className="flex flex-col gap-2">
        <fieldset className="m-0 flex max-h-[300px] flex-col gap-1 overflow-y-auto rounded-[14px] border border-fc-line p-1.5">
          <legend className="sr-only">Project</legend>
          {projects.map((p) => {
            const on = choice === p.id;
            const added = (p[field] || []).includes(refId);
            return (
              <label
                key={p.id}
                className={cx(
                  "flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[10px] border px-2.5 py-2 focus-within:ring-2 focus-within:ring-fc-accent",
                  on ? "border-fc-accent-line bg-fc-accent-soft" : "border-transparent hover:bg-fc-panel"
                )}
              >
                <input type="radio" name={`${nameId}-project`} value={p.id} checked={on} onChange={() => setChoice(p.id)} className="sr-only" />
                <RadioDot on={on} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-fc-ink">{p.name}</span>
                  <span className="truncate text-xs text-fc-muted">For {p.targetApp?.name || "your app"}</span>
                </span>
                {added ? <Tag tone="accent">Added</Tag> : <StatusPill status={p.status} className="hidden sm:inline-flex" />}
              </label>
            );
          })}
          <label
            className={cx(
              "flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[10px] border px-2.5 py-2 focus-within:ring-2 focus-within:ring-fc-accent",
              choice === NEW ? "border-fc-accent-line bg-fc-accent-soft" : "border-transparent hover:bg-fc-panel"
            )}
          >
            <input type="radio" name={`${nameId}-project`} value={NEW} checked={choice === NEW} onChange={() => setChoice(NEW)} className="sr-only" />
            <RadioDot on={choice === NEW} />
            <span className="flex items-center gap-1.5 text-sm font-medium text-fc-accent">
              <PlusIcon size={16} />
              New project
            </span>
          </label>
        </fieldset>
        {choice === NEW && (
          <label className="flex flex-col gap-1.5 text-[13px] font-medium text-fc-ink-2">
            Project name
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sleep routine UGC batch" className={inputClass} />
          </label>
        )}
      </form>
    </Modal>
  );
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx("box-border h-[18px] w-[18px] shrink-0 rounded-full", on ? "border-[5px] border-fc-accent" : "border-[1.5px] border-[#C4C4CC]")}
    />
  );
}

// Bottom confirmation after saving to a project. Clears itself after a few seconds.
interface SavedToastProps {
  toast: SavedProject | null;
  onDismiss: () => void;
}

export function SavedToast({ toast, onDismiss }: SavedToastProps) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [toast, onDismiss]);

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[92px] z-[60] flex justify-center px-4 md:bottom-6">
      {toast && (
        <div className="pointer-events-auto flex max-w-full items-center gap-3 rounded-xl bg-fc-ink py-2 pl-3.5 pr-2 text-sm text-white shadow-fc-pop">
          <CheckIcon size={16} className="shrink-0 text-[#9FE0B5]" />
          <span className="min-w-0 truncate">
            Saved to <span className="font-semibold">{toast.name}</span>
          </span>
          <Link href={routes.project(toast.id)} className="shrink-0 rounded-md px-2 py-1 font-medium text-[#C9C9F5] no-underline hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Open project
          </Link>
          <button type="button" aria-label="Dismiss" onClick={onDismiss} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
