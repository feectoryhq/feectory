"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useCatalog } from "../CatalogContext";
import { routes } from "@/libs/dashboard/routes";
import type { TrackedApp } from "@/types/dashboard";
import { useWorkspace } from "../WorkspaceProvider";
import { TopBar } from "../AppShell";
import { Button, EmptyState, Field, IconButton, Modal, PageBody, PageTitle, PillTabs, SearchInput, Tag, cx, inputClass } from "../ui";
import { AppsIcon, PlusIcon, SearchIcon } from "../icons";

// Follow toggle in the card corner: "Following" in the accent tint, "Follow" outlined.
export function FollowChip({ slug, name }: { slug: string; name: string }) {
  const { isFollowing, toggleFollow } = useWorkspace();
  const on = isFollowing(slug);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? "Following" : "Follow"} ${name}`}
      onClick={() => toggleFollow(slug)}
      className={cx(
        "relative z-10 inline-flex h-6 shrink-0 items-center rounded-full border px-[9px] text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
        on ? "border-transparent bg-fc-accent-tint text-fc-accent-ink hover:border-fc-accent-line" : "border-fc-field bg-white text-fc-ink-2 hover:bg-fc-panel"
      )}
    >
      {on ? "Following" : "Follow"}
    </button>
  );
}

function AppCard({ app }: { app: TrackedApp }) {
  return (
    <article className="relative flex flex-col gap-4 rounded-2xl border border-fc-line bg-white p-5 transition-shadow focus-within:shadow-fc-hover hover:shadow-fc-hover">
      <div className="flex items-center gap-3.5">
        <span aria-hidden="true" className="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[14px] text-[22px] font-bold text-white" style={{ background: app.color }}>
          {app.initial}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
          {/* Stretched link: the whole card opens the app page. */}
          <Link
            href={routes.app(app.slug)}
            className="truncate text-[17px] font-semibold tracking-[-0.01em] text-fc-ink no-underline after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-fc-accent"
          >
            {app.name}
          </Link>
          <span className="truncate text-[13px] text-fc-muted">{app.category}</span>
        </span>
        <FollowChip slug={app.slug} name={app.name} />
      </div>
      <p className="m-0 text-sm leading-[21px] text-fc-ink-2">{app.blurb}</p>
      <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
        {app.thumbs.map((c, i) => (
          <span key={i} className="rounded-lg" style={{ aspectRatio: "9 / 16", background: c }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 border-t border-fc-line-soft pt-3.5">
        <Tag>{app.counts.ads} {app.counts.ads === 1 ? "ad" : "ads"}</Tag>
        <Tag>{app.counts.organic} organic</Tag>
        <Tag>{app.counts.slideshows} {app.counts.slideshows === 1 ? "slideshow" : "slideshows"}</Tag>
      </div>
    </article>
  );
}

function SuggestAppModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  // Stable, so the Modal's focus effect doesn't re-run on every keystroke.
  const close = useCallback(() => {
    setName("");
    setLink("");
    setError("");
    onClose();
  }, [onClose]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return setError("Add the app's name");
    toast.success(`Thanks! We'll look at ${name.trim()}.`);
    close();
  }

  return (
    <Modal open={open} onClose={close} title="Suggest an app" description="Tell us which app you want to study. We review suggestions every week.">
      <form onSubmit={submit} className="mt-1 flex flex-col gap-3.5">
        <Field label="App name" error={error}>
          <input value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!error} placeholder="e.g. Lumen" className={inputClass} />
        </Field>
        <Field label="App Store or website link" hint="Optional">
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className={inputClass} />
        </Field>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Send suggestion
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AppsView() {
  const { isFollowing } = useWorkspace();
  const { apps: catalogApps, appGroups } = useCatalog();
  const tabs = useMemo(() => ["All", "Following", ...appGroups], [appGroups]);
  const [tab, setTab] = useState("All");
  const [query, setQuery] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const closeSuggest = useCallback(() => setSuggestOpen(false), []);

  const apps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogApps.filter(
      (a) =>
        (tab === "All" || (tab === "Following" ? isFollowing(a.slug) : a.group === tab)) &&
        (!q || `${a.name} ${a.category} ${a.blurb}`.toLowerCase().includes(q))
    );
  }, [catalogApps, tab, query, isFollowing]);

  return (
    <>
      <TopBar
        crumbs={[{ label: "Discover", href: routes.library }, { label: "Apps" }]}
        action={
          <Button variant="primary" onClick={() => setSuggestOpen(true)}>
            <PlusIcon size={16} />
            Suggest an app
          </Button>
        }
        mobileAction={
          <IconButton label="Suggest an app" variant="primary" size={44} className="rounded-xl" onClick={() => setSuggestOpen(true)}>
            <PlusIcon size={18} />
          </IconButton>
        }
      />
      <PageBody>
        <PageTitle accent="showcase" description="A curated list of apps worth studying. Open one to see every ad, organic video and slideshow it runs.">
          App
        </PageTitle>

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            label="Search apps"
            placeholder="Search apps"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full md:max-w-[300px] md:flex-[1_1_220px]"
          />
          <div className="-mx-4 w-[calc(100%+32px)] overflow-x-auto px-4 pb-0.5 md:mx-0 md:w-auto md:overflow-visible md:px-0 md:pb-0">
            <PillTabs label="Category" options={tabs} value={tab} onChange={setTab} className="flex-nowrap md:flex-wrap" />
          </div>
        </div>

        {apps.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))] sm:gap-6">
            {apps.map((app) => (
              <AppCard key={app.slug} app={app} />
            ))}
          </div>
        ) : query ? (
          <EmptyState icon={<SearchIcon size={24} />} title={`No apps match “${query.trim()}”`} action={<Button onClick={() => setQuery("")}>Clear search</Button>}>
            Try another name or category, or suggest the app and we’ll add it.
          </EmptyState>
        ) : tab === "Following" ? (
          <EmptyState icon={<AppsIcon size={26} strokeWidth={1.6} />} title="You’re not following any apps yet" action={<Button onClick={() => setTab("All")}>Browse all apps</Button>}>
            Follow an app to keep its newest ads and posts one click away.
          </EmptyState>
        ) : tab === "All" ? (
          <EmptyState icon={<AppsIcon size={26} strokeWidth={1.6} />} title="No apps yet" action={<Button onClick={() => setSuggestOpen(true)}>Suggest an app</Button>}>
            We’re adding apps. Tell us which one you want to study.
          </EmptyState>
        ) : (
          <EmptyState icon={<AppsIcon size={26} strokeWidth={1.6} />} title={`No ${tab.toLowerCase()} apps yet`} action={<Button onClick={() => setSuggestOpen(true)}>Suggest an app</Button>}>
            We’re adding apps to this category. Tell us which one you want to study.
          </EmptyState>
        )}
      </PageBody>
      <SuggestAppModal open={suggestOpen} onClose={closeSuggest} />
    </>
  );
}
