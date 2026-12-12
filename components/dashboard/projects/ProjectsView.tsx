"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { LibraryItem, NewProjectFields, ProjectStatus, ProjectView, Workspace } from "@/types/dashboard";
import { PROJECT_STATUSES } from "@/libs/dashboard/constants";
import { routes } from "@/libs/dashboard/routes";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import { AppBadge, Avatar, Button, EmptyState, IconButton, PageBody, PageTitle, PillTabs, Skeleton, StatusPill } from "../ui";
import { FolderIcon, PlusIcon } from "../icons";
import ProjectFormModal from "./ProjectFormModal";

const GRID = "grid grid-cols-1 gap-4 min-[600px]:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] sm:gap-6";
type StatusTab = "All" | ProjectStatus;

const STATUS_TABS: StatusTab[] = ["All", ...PROJECT_STATUSES];

interface ProjectCardProps {
  project: ProjectView;
  getItem: Workspace["getItem"];
}

function ProjectCard({ project, getItem }: ProjectCardProps) {
  const thumbs = project.refIds
    .map((id) => getItem(id))
    .filter((item): item is LibraryItem => Boolean(item))
    .slice(0, 3);
  const refs = project.refIds.length;
  return (
    <Link
      href={routes.project(project.id)}
      className="flex flex-col gap-[18px] rounded-2xl border border-fc-line bg-white p-5 text-fc-ink no-underline transition-shadow hover:shadow-fc-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
    >
      <div className="flex items-center justify-between gap-3">
        <StatusPill status={project.status} />
        <span className="text-xs text-fc-muted">{project.updated}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-[17px] font-semibold leading-6 tracking-[-0.01em]">{project.name}</span>
        <span className="flex min-w-0 items-center gap-2 text-[13px] text-fc-ink-3">
          <AppBadge initial={project.targetApp.initial} color={project.targetApp.color} size={20} />
          <span className="truncate">For {project.targetApp.name}</span>
        </span>
      </div>
      <div className="mt-auto flex items-center justify-between border-t border-fc-line-soft pt-4">
        <div className="flex items-center gap-2.5">
          <div aria-hidden="true" className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-8 w-[22px] rounded-[5px] bg-fc-skel" style={thumbs[i] ? { background: thumbs[i].bg } : undefined} />
            ))}
          </div>
          <span className="text-[13px] text-fc-ink-3">
            {refs} {refs === 1 ? "reference" : "references"}
            {project.draftCount ? ` · ${project.draftCount} ${project.draftCount === 1 ? "draft" : "drafts"}` : ""}
          </span>
        </div>
        <Avatar initial={project.owner} size={28} />
      </div>
    </Link>
  );
}

function ProjectCardSkeleton() {
  return (
    <div className="flex flex-col gap-[18px] rounded-2xl border border-fc-line p-5">
      <div className="flex justify-between">
        <Skeleton className="h-6 w-[84px] rounded-full bg-fc-skel" />
        <Skeleton className="h-2.5 w-14 bg-fc-skel" />
      </div>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-3.5 w-[70%]" />
        <Skeleton className="h-2.5 w-2/5 bg-fc-skel" />
      </div>
      <div className="flex gap-1 border-t border-fc-line-soft pt-4">
        <Skeleton className="h-8 w-[22px] rounded-[5px] bg-fc-skel" />
        <Skeleton className="h-8 w-[22px] rounded-[5px]" />
        <Skeleton className="h-8 w-[22px] rounded-[5px] bg-fc-skel" />
      </div>
    </div>
  );
}

export default function ProjectsView() {
  const { projects, getItem, createProject, hydrated } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  // ?preview=empty|loading shows those states for design review.
  const preview = params.get("preview");

  const [tab, setTab] = useState<StatusTab>("All");
  const [creating, setCreating] = useState(false);
  const openCreate = useCallback(() => setCreating(true), []);
  const closeCreate = useCallback(() => setCreating(false), []);

  const all = useMemo(() => (preview === "empty" ? [] : projects), [preview, projects]);
  const loading = preview === "loading" || (!hydrated && preview !== "empty");
  const isEmpty = !loading && all.length === 0;
  const list = tab === "All" ? all : all.filter((p) => p.status === tab);
  const tabOptions = STATUS_TABS.map((s) => ({ value: s, label: s }));

  function create(fields: NewProjectFields) {
    const id = createProject(fields);
    setCreating(false);
    router.push(routes.project(id));
  }

  return (
    <>
      <TopBar
        crumbs={[{ label: "Create" }, { label: "Projects" }]}
        action={
          <Button variant="primary" onClick={openCreate}>
            <PlusIcon size={16} strokeWidth={2} />
            New project
          </Button>
        }
        mobileAction={
          <IconButton label="New project" variant="primary" size={44} className="rounded-xl" onClick={openCreate}>
            <PlusIcon size={18} strokeWidth={2} />
          </IconButton>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle accent="projects" description="Turn saved references into briefs and finished content for each app.">
            Your
          </PageTitle>
          {!isEmpty && <PillTabs label="Status" options={tabOptions} value={tab} onChange={setTab} />}
        </div>

        {loading ? (
          <div aria-busy="true" aria-label="Loading projects" className={GRID}>
            {Array.from({ length: 6 }, (_, i) => (
              <ProjectCardSkeleton key={i} />
            ))}
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={<FolderIcon size={26} strokeWidth={1.6} />}
            title="Start your first project"
            action={
              <>
                <Button variant="primary" onClick={openCreate}>
                  <PlusIcon size={16} strokeWidth={2} />
                  New project
                </Button>
                <Button variant="ghost" href={routes.collections}>
                  Start from a collection
                </Button>
              </>
            }
          >
            A project pairs saved references with a brief and the assets you upload, so the whole team builds from the same idea.
          </EmptyState>
        ) : list.length === 0 ? (
          <EmptyState icon={<FolderIcon size={26} strokeWidth={1.6} />} title={`No ${tab.toLowerCase()} projects`} action={<Button onClick={() => setTab("All")}>Show all projects</Button>}>
            Change a project’s status from its page, or start a new one.
          </EmptyState>
        ) : (
          <div className={GRID}>
            {list.map((p) => (
              <ProjectCard key={p.id} project={p} getItem={getItem} />
            ))}
          </div>
        )}
      </PageBody>
      {creating && <ProjectFormModal onClose={closeCreate} onCreate={create} />}
    </>
  );
}
