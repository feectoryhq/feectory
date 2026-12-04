"use client";

import { useEffect, useMemo, useState } from "react";
import { HOOK_LANGUAGES, HOOK_MOODS } from "@/libs/dashboard/constants";
import { useCatalog } from "../CatalogContext";
import { routes } from "@/libs/dashboard/routes";
import { TopBar } from "../AppShell";
import HookCard from "../HookCard";
import { Button, EmptyState, FilterMenu, PageBody, PageTitle, PillTabs, SearchInput } from "../ui";
import { HookIcon, SearchIcon } from "../icons";
import { readLastHook } from "./lastHook";

export default function HooksView() {
  const { hooks: catalogHooks, getHook } = useCatalog();
  const [query, setQuery] = useState("");
  const [mood, setMood] = useState("All");
  const [language, setLanguage] = useState<string | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);

  useEffect(() => {
    const id = readLastHook();
    if (id && getHook(id)) setLastId(id);
  }, [getHook]);

  const hooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogHooks.filter(
      (h) =>
        (mood === "All" || h.mood === mood) &&
        (!language || h.language === language) &&
        (!q || `${h.line} ${h.character} ${h.tags.join(" ")}`.toLowerCase().includes(q))
    );
  }, [catalogHooks, query, mood, language]);

  // Demo mode opens on the last hook picked, or the first in the catalog.
  const demoHookId = lastId || catalogHooks[0]?.id;
  const demoHref = demoHookId ? routes.hook(demoHookId) : routes.hooks;

  function clear() {
    setQuery("");
    setMood("All");
    setLanguage(null);
  }

  return (
    <>
      <TopBar
        crumbs={[{ label: "Create", href: routes.projects }, { label: "Hooks" }]}
        action={
          <Button variant="primary" href={demoHref}>
            <HookIcon size={16} strokeWidth={1.8} />
            Open demo mode
          </Button>
        }
        mobileAction={
          <Button variant="primary" href={demoHref}>
            Demo mode
          </Button>
        }
      />
      <PageBody>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-fc-muted md:hidden">Create</span>
          <PageTitle
            accent="library"
            description={
              <>
                <span className="md:hidden">AI-UGC openers, 3 to 5 seconds.</span>
                <span className="hidden md:inline">Short AI-UGC openers, 3 to 5 seconds. Pick one and stitch it to your app demo.</span>
              </>
            }
          >
            Hook
          </PageTitle>
        </div>

        <div className="-mt-3 flex flex-wrap items-center gap-3 md:mt-0">
          <SearchInput
            label="Search hooks"
            placeholder="Search lines or characters"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="hidden md:flex md:max-w-[320px] md:flex-[1_1_240px]"
          />
          <PillTabs
            label="Mood"
            options={HOOK_MOODS}
            value={mood}
            onChange={setMood}
            className="-mx-4 w-[calc(100%+32px)] flex-nowrap overflow-x-auto px-4 pb-0.5 md:mx-0 md:w-auto md:flex-wrap md:overflow-visible md:px-0 md:pb-0"
          />
          <span className="hidden flex-1 md:block" />
          <div className="hidden md:block">
            <FilterMenu
              label="Language"
              anyLabel="All languages"
              value={language}
              onChange={setLanguage}
              options={HOOK_LANGUAGES.map((l) => ({ ...l, count: catalogHooks.filter((h) => h.language === l.value).length }))}
            />
          </div>
        </div>

        {catalogHooks.length === 0 ? (
          <EmptyState icon={<SearchIcon size={24} />} title="No hooks yet">
            We’re adding hooks. Check back soon.
          </EmptyState>
        ) : hooks.length === 0 ? (
          <EmptyState icon={<SearchIcon size={24} />} title="No hooks match" action={<Button onClick={clear}>Clear filters</Button>}>
            Try another mood, language or search.
          </EmptyState>
        ) : (
          <div className="-mt-3 grid grid-cols-2 gap-3 md:mt-0 md:grid-cols-[repeat(auto-fill,minmax(196px,1fr))] md:gap-5">
            {hooks.map((h) => (
              <div key={h.id} className="min-w-0">
                <HookCard hook={h} href={routes.hook(h.id)} selected={h.id === lastId} />
              </div>
            ))}
          </div>
        )}
      </PageBody>
    </>
  );
}
