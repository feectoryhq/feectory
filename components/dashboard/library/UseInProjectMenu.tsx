"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { routes } from "@/libs/dashboard/routes";
import type { LibraryItem, ProjectView } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { AppBadge, StatusPill, cx, useOutsideClose } from "../ui";
import { CheckIcon, PlusIcon } from "../icons";

interface UseInProjectMenuProps {
  item: LibraryItem;
  placement?: "below" | "above";
  align?: "left" | "right";
  className?: string;
  triggerClassName?: string;
  children?: ReactNode;
}

// "Use in project": pick a project to add this item to as a reference (then
// open it), or start a new project from the item.
export default function UseInProjectMenu({ item, placement = "below", align = "left", className, triggerClassName, children }: UseInProjectMenuProps) {
  const router = useRouter();
  const { projects, updateProject, createProject } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);

  function pick(project: ProjectView) {
    if (!project.refIds.includes(item.id)) updateProject(project.id, { refIds: [item.id, ...project.refIds] });
    setOpen(false);
    router.push(routes.project(project.id));
  }

  function createNew() {
    const name = item.hook.length > 40 ? `${item.hook.slice(0, 40).trim()}…` : item.hook;
    const id = createProject({ name: `From “${name}”`, refIds: [item.id] });
    setOpen(false);
    router.push(routes.project(id));
  }

  return (
    <div ref={ref} className={cx("relative", className)}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={triggerClassName}>
        {children}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Add to a project"
          className={cx(
            "absolute z-30 w-[320px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[14px] border border-fc-field bg-white text-fc-ink shadow-fc-pop",
            placement === "above" ? "bottom-full mb-2" : "top-full mt-2",
            align === "right" ? "right-0" : "left-0"
          )}
        >
          <div className="px-4 pb-2 pt-3.5 text-sm font-semibold">Add to a project</div>
          <div className="flex max-h-64 flex-col overflow-y-auto px-1.5 pb-1.5">
            {projects.length === 0 && <p className="m-0 px-2.5 py-2 text-[13px] text-fc-muted">No projects yet.</p>}
            {projects.map((p) => {
              const has = p.refIds.includes(item.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="menuitem"
                  onClick={() => pick(p)}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left hover:bg-fc-panel focus-visible:bg-fc-panel focus-visible:outline-none"
                >
                  <AppBadge initial={p.targetApp.initial} color={p.targetApp.color} size={22} />
                  <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                  {has ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-fc-accent-ink">
                      <CheckIcon size={14} />
                      Added
                    </span>
                  ) : (
                    <StatusPill status={p.status} />
                  )}
                </button>
              );
            })}
          </div>
          <div className="border-t border-fc-line p-2">
            <button
              type="button"
              role="menuitem"
              onClick={createNew}
              className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-fc-accent hover:bg-fc-accent-soft focus-visible:bg-fc-accent-soft focus-visible:outline-none"
            >
              <PlusIcon size={16} />
              New project from this ad
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
