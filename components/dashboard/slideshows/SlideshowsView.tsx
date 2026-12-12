"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { SLIDESHOW_PLATFORMS } from "@/libs/dashboard/constants";
import type { Slideshow, SlideshowPlatform } from "@/types/dashboard";
import { useCatalog } from "../CatalogContext";
import { routes } from "@/libs/dashboard/routes";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import { AppBadge, Button, EmptyState, Field, IconButton, Modal, PageBody, PageTitle, PillTabs, Tag, inputClass } from "../ui";
import { PlusIcon, SlidesIcon } from "../icons";

// Three fanned 3:4 cards with the cover slide on top.
function SlideStack({ show }: { show: Slideshow }) {
  const card = "absolute left-1/2 top-1/2 w-[52%] rounded-lg";
  return (
    <div aria-hidden="true" className="relative overflow-hidden rounded-[10px] bg-[#F7F7F8]" style={{ aspectRatio: "1 / 1" }}>
      <div
        className={`${card} border border-white/40`}
        style={{ aspectRatio: "3 / 4", background: show.c3, transform: "translate(-50%, -50%) translateX(26px) rotate(6deg)" }}
      />
      <div className={`${card} border border-white/40`} style={{ aspectRatio: "3 / 4", background: show.c2, transform: "translate(-50%, -50%) translateX(13px) rotate(3deg)" }} />
      <div
        className={`${card} box-border flex flex-col justify-between border border-white/50 p-3`}
        style={{ aspectRatio: "3 / 4", background: show.c1, transform: "translate(-50%, -50%)" }}
      >
        <span className="text-[10px] font-semibold text-white/80">1 / {show.count}</span>
        <span className="text-sm font-bold leading-[18px] text-white">{show.title}</span>
      </div>
    </div>
  );
}

function SlideshowCard({ show }: { show: Slideshow }) {
  return (
    <Link
      href={routes.slideshow(show.id)}
      className="flex flex-col gap-3.5 rounded-2xl border border-fc-line bg-white px-2.5 pb-4 pt-2.5 text-fc-ink no-underline transition-shadow hover:shadow-fc-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
    >
      <SlideStack show={show} />
      <div className="flex flex-col gap-1.5 px-1.5">
        <span className="truncate text-[15px] font-semibold">{show.title}</span>
        <div className="flex min-w-0 items-center gap-2 text-[13px] text-fc-ink-3">
          <AppBadge initial={show.initial} color={show.c1} size={20} />
          <span className="truncate">{show.app}</span>
          <Tag className="ml-auto h-[22px]">{show.platform}</Tag>
          <span className="shrink-0 text-xs text-fc-muted">{show.count} slides</span>
        </div>
      </div>
    </Link>
  );
}

function NewSlideshowModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { createProject } = useWorkspace();
  const router = useRouter();
  const [name, setName] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const id = createProject({ name: name.trim() || "Untitled slideshow", extra: { format: "Slideshow", slideshowIds: [] } });
    setName("");
    onClose();
    router.push(routes.project(id));
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New slideshow"
      description="Slideshows are built inside a project, next to the examples you reference."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="new-slideshow-form" disabled={!name.trim()}>
            Create project
          </Button>
        </>
      }
    >
      <form id="new-slideshow-form" onSubmit={submit}>
        <Field label="Name">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning habit slideshows" className={inputClass} />
        </Field>
      </form>
    </Modal>
  );
}

export default function SlideshowsView() {
  const [platform, setPlatform] = useState<"All" | SlideshowPlatform>("All");
  const [newOpen, setNewOpen] = useState(false);
  const openNew = useCallback(() => setNewOpen(true), []);
  const closeNew = useCallback(() => setNewOpen(false), []);

  const { slideshows } = useCatalog();
  const shows = useMemo(() => (platform === "All" ? slideshows : slideshows.filter((s) => s.platform === platform)), [slideshows, platform]);

  return (
    <>
      <TopBar
        crumbs={[{ label: "Create", href: routes.projects }, { label: "Slideshows" }]}
        action={
          <Button variant="primary" onClick={openNew}>
            <PlusIcon size={16} strokeWidth={2} />
            New slideshow
          </Button>
        }
        mobileAction={
          <IconButton label="New slideshow" variant="primary" size={44} className="rounded-xl" onClick={openNew}>
            <PlusIcon size={18} />
          </IconButton>
        }
      />
      <PageBody>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <PageTitle accent="examples" description="Photo carousels from top apps, slide by slide. Open one to study the pacing.">
            Slideshow
          </PageTitle>
          <PillTabs label="Platform" options={SLIDESHOW_PLATFORMS} value={platform} onChange={setPlatform} />
        </div>

        {slideshows.length === 0 ? (
          <EmptyState icon={<SlidesIcon size={26} strokeWidth={1.6} />} title="No slideshows yet">
            We’re adding slideshows. Check back soon.
          </EmptyState>
        ) : shows.length === 0 ? (
          <EmptyState icon={<SlidesIcon size={26} strokeWidth={1.6} />} title={`No ${platform} slideshows yet`} action={<Button onClick={() => setPlatform("All")}>Show all platforms</Button>}>
            Try another platform.
          </EmptyState>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-4 sm:gap-6">
            {shows.map((s) => (
              <SlideshowCard key={s.id} show={s} />
            ))}
          </div>
        )}
      </PageBody>
      <NewSlideshowModal open={newOpen} onClose={closeNew} />
    </>
  );
}
