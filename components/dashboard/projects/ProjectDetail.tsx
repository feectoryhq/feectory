"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import toast from "react-hot-toast";
import type { LibraryItem, ProjectBrief, ProjectStatus, ReferenceUse } from "@/types/dashboard";
import { PROJECT_STATUSES } from "@/libs/dashboard/constants";
import { routes } from "@/libs/dashboard/routes";
import { REFERENCE_USES, projectBrief, projectRefUses } from "@/libs/dashboard/project-data";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar, displayName } from "../AppShell";
import { AppBadge, Button, Field, IconButton, Modal, PageBody, Skeleton, StatusPill, cx, inputClass } from "../ui";
import { ChevronDownIcon, CloseIcon, EditIcon, FolderIcon, PlayIcon, PlusIcon, TrashIcon } from "../icons";
import { AccentTitle, ActionMenu, ConfirmDialog, ItemPickerModal, NotFoundState } from "../collections/shared";
import { UploadIcon } from "../collections/icons";
import BriefEditor from "./BriefEditor";
import ProjectAssets from "./ProjectAssets";
import ProjectDrafts from "./ProjectDrafts";

async function copyBriefLink(id: string) {
  try {
    await navigator.clipboard.writeText(`${window.location.origin}${routes.project(id)}`);
    toast.success("Link to the brief copied");
  } catch {
    toast.error("Could not copy the link");
  }
}

interface StatusMenuProps {
  status: ProjectStatus;
  onChange: (status: ProjectStatus) => void;
}

function StatusMenu({ status, onChange }: StatusMenuProps) {
  return (
    <ActionMenu
      label="Project status"
      align="left"
      items={PROJECT_STATUSES.map((s) => ({ label: s, checked: s === status, onSelect: () => onChange(s) }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Status: ${status}. Change status`}
          onClick={toggle}
          className="inline-flex items-center gap-1 rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
        >
          <StatusPill status={status} className="pr-2" />
          <ChevronDownIcon size={14} strokeWidth={2} className="-ml-0.5 text-fc-muted" />
        </button>
      )}
    />
  );
}

/** A reference's label, or "" for none. */
type ReferenceLabel = ReferenceUse | "";

interface ReferenceCardProps {
  item: LibraryItem;
  use?: ReferenceLabel;
  onUse: (itemId: string, use: ReferenceLabel) => void;
  onRemove: (item: LibraryItem) => void;
}

function ReferenceCard({ item, use, onUse, onRemove }: ReferenceCardProps) {
  const uses = use && !REFERENCE_USES.includes(use) ? [use, ...REFERENCE_USES] : REFERENCE_USES;
  return (
    <div className="group/ref flex w-[148px] flex-none flex-col gap-2">
      <div className="relative">
        <Link
          href={routes.item(item.id)}
          aria-label={`Open reference from ${item.app}: ${item.hook}`}
          className="relative block aspect-[9/16] overflow-hidden rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
          style={{ background: item.bg }}
        >
          <span className="absolute inset-x-2.5 top-[16%] line-clamp-5 text-center text-xs font-semibold leading-4 text-white">{item.caption}</span>
          <span aria-hidden="true" className="absolute left-1/2 top-[60%] -ml-[15px] -mt-[15px] flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white/[0.92] text-fc-ink transition-transform group-hover/ref:scale-105">
            <PlayIcon size={12} />
          </span>
        </Link>
        <button
          type="button"
          onClick={() => onRemove(item)}
          aria-label={`Remove reference “${item.hook}”`}
          title="Remove reference"
          className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.92] text-fc-ink shadow-xs transition-opacity hover:bg-white focus-visible:opacity-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent group-hover/ref:opacity-100 [@media(hover:hover)]:opacity-0"
        >
          <CloseIcon size={12} strokeWidth={2} />
        </button>
      </div>
      <span className="truncate text-xs font-medium text-fc-ink-2">
        {item.app} · {item.platform}
      </span>
      <label className="relative inline-flex self-start">
        <span className="sr-only">How this reference is used</span>
        <select
          value={use || ""}
          onChange={(e) => onUse(item.id, e.target.value as ReferenceLabel)}
          className={cx(
            "h-[22px] cursor-pointer appearance-none rounded-md border-0 bg-none py-0 pl-2 pr-[22px] text-[11px] font-semibold focus:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
            use ? "bg-fc-accent-tint text-fc-accent-ink" : "bg-fc-chip text-fc-muted"
          )}
        >
          <option value="">Add label</option>
          {uses.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <ChevronDownIcon size={11} strokeWidth={2.2} className={cx("pointer-events-none absolute right-1.5 top-[5.5px]", use ? "text-fc-accent-ink" : "text-fc-muted")} />
      </label>
    </div>
  );
}

interface RenameModalProps {
  name: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

function RenameModal({ name, onClose, onSave }: RenameModalProps) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState("");
  return (
    <Modal open onClose={onClose} title="Rename project" size="md">
      <form
        noValidate
        className="mt-2 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!value.trim()) return setError("Give the project a name.");
          onSave(value.trim());
        }}
      >
        <Field label="Name" error={error}>
          <input type="text" value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={!!error} maxLength={80} className={inputClass} />
        </Field>
        <div className="mt-1 flex justify-end gap-2">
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

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading project" className="flex flex-col gap-7">
      <div className="flex flex-col gap-3">
        <div className="flex gap-2.5">
          <Skeleton className="h-6 w-[100px] rounded-full bg-fc-skel" />
          <Skeleton className="h-6 w-[110px] bg-fc-skel" />
        </div>
        <Skeleton className="h-8 w-[min(380px,80%)]" />
      </div>
      <div className="flex flex-col gap-4 rounded-2xl border border-fc-line bg-fc-panel p-5">
        <Skeleton className="h-4 w-32" />
        <div className="flex gap-3.5 overflow-hidden">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/16] w-[148px] shrink-0 rounded-xl bg-fc-skel" />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-6">
        <Skeleton className="h-[360px] min-w-0 flex-[2_1_480px] rounded-2xl bg-fc-skel" />
        <Skeleton className="h-[260px] min-w-0 flex-[1_1_300px] rounded-2xl bg-fc-skel" />
      </div>
    </div>
  );
}

type ProjectDialog = "refs" | "rename" | "delete";

export default function ProjectDetail({ id }: { id: string }) {
  const router = useRouter();
  const { hydrated, user, getProject, getItem, updateProject, saveBriefField, addToProject, removeFromProject, setReferenceUse, deleteProject } = useWorkspace();
  const project = getProject(id);
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);
  const [leaving, setLeaving] = useState(false);
  const closeDialog = useCallback(() => setDialog(null), []);

  const references = useMemo(() => (project ? project.refIds.map((rid) => getItem(rid)).filter((item): item is LibraryItem => Boolean(item)) : []), [project, getItem]);
  const brief = useMemo(() => (project ? projectBrief(project) : null), [project]);
  const uses: Record<string, ReferenceLabel> = project ? projectRefUses(project) : {};

  // Only the edited field is sent, so fields changed elsewhere are kept.
  const saveBrief = useCallback((key: keyof ProjectBrief, text: string) => saveBriefField(id, key, text), [id, saveBriefField]);

  const crumbs = [{ label: "Projects", href: routes.projects }, { label: !hydrated || leaving ? "…" : project ? project.name : "Not found" }];

  if (!hydrated || leaving) {
    return (
      <>
        <TopBar crumbs={crumbs} />
        <PageBody>
          <DetailSkeleton />
        </PageBody>
      </>
    );
  }

  if (!project) {
    return (
      <>
        <TopBar crumbs={crumbs} />
        <PageBody>
          <NotFoundState icon={<FolderIcon size={26} strokeWidth={1.6} />} title="Project not found" action={<Button href={routes.projects}>Back to projects</Button>}>
            It may have been deleted, or the link is wrong.
          </NotFoundState>
        </PageBody>
      </>
    );
  }

  const published = project.status === "Published";
  const setStatus = (status: ProjectStatus) => updateProject(id, { status });
  const togglePublished = () => {
    setStatus(published ? "In progress" : "Published");
    toast.success(published ? "Moved back to In progress" : "Marked as published");
  };

  const setUse = (itemId: string, use: ReferenceLabel) => setReferenceUse(id, itemId, use);
  const toggleRef = (itemId: string, inside: boolean) => {
    const current = getProject(id);
    if (!current) return;
    const has = current.refIds.includes(itemId);
    if (inside === has) return;
    if (inside) addToProject(id, "refIds", [itemId]);
    else removeFromProject(id, "refIds", [itemId]);
  };
  const removeRef = (item: LibraryItem) => {
    toggleRef(item.id, false);
    toast((t) => (
      <span className="flex items-center gap-3 text-sm">
        Reference removed
        <button
          type="button"
          className="font-medium text-fc-accent hover:text-fc-accent-hover"
          onClick={() => {
            toggleRef(item.id, true);
            toast.dismiss(t.id);
          }}
        >
          Undo
        </button>
      </span>
    ));
  };

  const confirmDelete = () => {
    const name = project.name;
    setDialog(null);
    setLeaving(true);
    deleteProject(id);
    toast.success(`Deleted “${name}”`);
    router.push(routes.projects);
  };

  const me = displayName(user);
  const ownerName = me;
  const refCount = project.refIds.length;
  const menuItems = [
    { label: "Rename", icon: <EditIcon size={16} className="text-fc-muted" />, onSelect: () => setDialog("rename") },
    { label: "Delete project", icon: <TrashIcon size={16} />, danger: true, onSelect: () => setDialog("delete") },
  ];

  return (
    <>
      <TopBar
        crumbs={crumbs}
        action={
          <>
            <Button className="px-3.5" onClick={() => copyBriefLink(id)}>
              Share brief
            </Button>
            <Button variant={published ? "secondary" : "primary"} onClick={togglePublished}>
              {published ? "Reopen project" : "Mark as published"}
            </Button>
            <ActionMenu label="More project actions" items={menuItems} />
          </>
        }
        mobileAction={
          <>
            <IconButton label="Share brief" size={44} variant="ghost" className="rounded-xl" onClick={() => copyBriefLink(id)}>
              <UploadIcon size={18} />
            </IconButton>
            <ActionMenu
              label="More project actions"
              items={[{ label: published ? "Reopen project" : "Mark as published", icon: <FolderIcon size={16} className="text-fc-muted" />, onSelect: togglePublished }, ...menuItems]}
            />
          </>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusMenu status={project.status} onChange={setStatus} />
              <span className="flex items-center gap-1.5 text-[13px] text-fc-ink-3">
                <AppBadge initial={project.targetApp.initial} color={project.targetApp.color} size={20} />
                For {project.targetApp.name}
              </span>
            </div>
            <AccentTitle name={project.name} />
          </div>
          <span className="text-[13px] text-fc-muted">
            Owner {ownerName}
          </span>
        </div>

        <section aria-labelledby="project-refs" className="flex min-w-0 flex-col gap-4 rounded-2xl border border-fc-line bg-fc-panel p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <h2 id="project-refs" className="m-0 text-base font-semibold">
                References
              </h2>
              <span className="text-[13px] text-fc-muted">
                {refCount} {refCount === 1 ? "item" : "items"}
              </span>
            </div>
            <Button size="sm" className="h-9 rounded-[10px]" onClick={() => setDialog("refs")}>
              <PlusIcon size={14} strokeWidth={2} />
              Add from library
            </Button>
          </div>
          <div className="-mx-4 flex gap-3.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
            {references.map((item) => (
              <ReferenceCard key={item.id} item={item} use={uses[item.id]} onUse={setUse} onRemove={removeRef} />
            ))}
            <button
              type="button"
              onClick={() => setDialog("refs")}
              className="flex aspect-[9/16] w-[148px] flex-none flex-col items-center justify-center gap-2 self-start rounded-xl border border-dashed border-[#D0D0D8] bg-white text-[13px] font-medium text-fc-ink-3 transition-colors hover:border-fc-accent-line hover:text-fc-ink focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
            >
              <PlusIcon size={18} strokeWidth={2} className="text-fc-accent" />
              Add reference
            </button>
          </div>
        </section>

        <div className="flex flex-wrap items-start gap-6">
          {/* `brief` is only null when there is no project, which returned above. */}
          <BriefEditor brief={brief!} references={references} getItem={getItem} onSave={saveBrief} />
          <ProjectAssets />
        </div>

        <ProjectDrafts projectId={id} getItem={getItem} />
      </PageBody>

      <ItemPickerModal
        open={dialog === "refs"}
        onClose={closeDialog}
        title={`References for “${project.name}”`}
        description="Pick posts from your library. Changes save as you go."
        selectedIds={project.refIds}
        onToggle={toggleRef}
      />
      {dialog === "rename" && (
        <RenameModal
          name={project.name}
          onClose={closeDialog}
          onSave={(name) => {
            updateProject(id, { name });
            setDialog(null);
          }}
        />
      )}
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={closeDialog}
        onConfirm={confirmDelete}
        title={`Delete “${project.name}”?`}
        description={`The ${refCount} ${refCount === 1 ? "reference stays" : "references stay"} in your library. The brief and uploaded assets are removed.`}
      />
    </>
  );
}
