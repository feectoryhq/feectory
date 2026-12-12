"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useWorkspace } from "./WorkspaceProvider";
import { Checkbox, IconButton, buttonClass, cx } from "./ui";
import { CloseIcon, PlusIcon, SearchIcon } from "./icons";

interface SavePopoverProps {
  itemId: string;
  onClose?: () => void;
  className?: string;
}

// Collection checklist for one item, with an inline "New collection" field.
export default function SavePopover({ itemId, onClose, className }: SavePopoverProps) {
  const { collections, setInCollection, createCollection } = useWorkspace();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? collections.filter((c) => c.name.toLowerCase().includes(q)) : collections;
  }, [collections, query]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    createCollection(draft || "Untitled collection", { itemId });
    setDraft("");
    setCreating(false);
  }

  return (
    <div role="dialog" aria-label="Save to collection" className={cx("w-[320px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[14px] border border-fc-field bg-white text-fc-ink shadow-fc-pop", className)}>
      <div className="flex items-center justify-between pb-2.5 pl-4 pr-3 pt-3.5">
        <span className="text-sm font-semibold">Save to collection</span>
        {onClose && (
          <IconButton label="Close" variant="ghost" size={32} onClick={onClose}>
            <CloseIcon size={16} />
          </IconButton>
        )}
      </div>
      <div className="px-3 pb-2">
        <label className="flex h-9 items-center gap-2 rounded-[9px] border border-fc-field px-2.5 text-fc-label focus-within:border-fc-accent focus-within:shadow-fc-focus">
          <SearchIcon size={14} />
          <span className="sr-only">Find a collection</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a collection"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-fc-ink outline-hidden placeholder:text-fc-label focus:ring-0"
          />
        </label>
      </div>
      <div className="flex max-h-60 flex-col overflow-y-auto px-1.5 pb-1.5">
        {list.length === 0 && <p className="m-0 px-2.5 py-3 text-[13px] text-fc-muted">No collections match “{query}”.</p>}
        {list.map((c) => {
          const checked = c.itemIds.includes(itemId);
          return (
            <label key={c.id} className={cx("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5", checked ? "bg-fc-accent-soft" : "hover:bg-fc-panel")}>
              <Checkbox checked={checked} onChange={() => setInCollection(c.id, itemId, !checked)} />
              <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
              <span className="text-xs tabular-nums text-fc-muted">{c.itemIds.length}</span>
            </label>
          );
        })}
      </div>
      <div className="border-t border-fc-line p-2">
        {creating ? (
          <form onSubmit={submit} className="flex gap-1.5 p-0.5">
            <label className="flex h-9 min-w-0 flex-1 items-center rounded-[9px] border border-fc-accent px-2.5 shadow-fc-focus">
              <span className="sr-only">Collection name</span>
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setCreating(false))}
                placeholder="Collection name"
                className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[13px] text-fc-ink outline-hidden focus:ring-0"
              />
            </label>
            <button type="submit" className={buttonClass({ variant: "primary", size: "sm", className: "h-9 rounded-[9px]" })}>
              Create
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setCreating(true)} className="flex h-10 w-full items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-fc-accent hover:bg-fc-accent-soft">
            <PlusIcon size={16} />
            New collection
          </button>
        )}
      </div>
    </div>
  );
}
