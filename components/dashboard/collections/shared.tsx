"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useWorkspace } from "../WorkspaceProvider";
import { Button, Checkbox, EmptyState, Modal, PageTitle, SearchInput, cx, useOutsideClose } from "../ui";
import { ChevronDownIcon, MoreIcon, PlayIcon, SearchIcon } from "../icons";

// Page title where one word of a user-given name gets the serif accent.
// Defaults to the last word ("Sleep & wellness *hooks*").
interface AccentTitleProps {
  name: string;
  /** Word to accent; falls back to the last word when missing or not found. */
  accent?: string;
  description?: ReactNode;
  className?: string;
}

export function AccentTitle({ name, accent, description, className }: AccentTitleProps) {
  const words = name.trim().split(/\s+/);
  let idx = accent ? words.lastIndexOf(accent) : -1;
  if (idx < 0) idx = words.length - 1;
  const before = words.slice(0, idx).join(" ");
  const after = words.slice(idx + 1).join(" ");
  return (
    <PageTitle accent={words[idx]} after={after || undefined} description={description} className={cx("min-w-0 [&_h1]:wrap-break-word", className)}>
      {before}
    </PageTitle>
  );
}

export interface ActionMenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  danger?: boolean;
  /** Set (true or false) to render the item as a radio option. */
  checked?: boolean;
  divider?: boolean;
}

interface ActionMenuProps {
  label: string;
  items: ActionMenuItem[];
  align?: "left" | "right";
  /** Custom trigger in place of the default "more" button. */
  trigger?: (state: { open: boolean; toggle: () => void }) => ReactNode;
  className?: string;
  menuClassName?: string;
}

// Button that opens a small menu of actions.
export function ActionMenu({ label, items, align = "right", trigger, className, menuClassName }: ActionMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  return (
    <div ref={ref} className={cx("relative", className)}>
      {trigger ? (
        trigger({ open, toggle: () => setOpen((o) => !o) })
      ) : (
        <button
          type="button"
          aria-label={label}
          title={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={cx(
            "inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-fc-field bg-white text-fc-ink-2 transition-colors hover:bg-fc-panel focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
            open && "bg-fc-chip"
          )}
        >
          <MoreIcon size={18} />
        </button>
      )}
      {open && (
        <div
          role="menu"
          aria-label={label}
          className={cx(
            "absolute top-full z-30 mt-2 min-w-[200px] rounded-[14px] border border-fc-field bg-white p-1.5 shadow-fc-pop",
            align === "right" ? "right-0" : "left-0",
            menuClassName
          )}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role={item.checked != null ? "menuitemradio" : "menuitem"}
              aria-checked={item.checked != null ? item.checked : undefined}
              onClick={() => {
                close();
                item.onSelect();
              }}
              className={cx(
                "flex h-9 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
                item.danger ? "text-fc-danger hover:bg-[#FBEDED]" : item.checked ? "bg-fc-accent-soft font-medium text-fc-accent-ink" : "text-fc-ink hover:bg-fc-chip",
                item.divider && "mt-1 border-t border-fc-line-soft"
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Ghost "Recently added ⌄" style dropdown.
interface SortMenuProps<T extends string> {
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
}

export function SortMenu<T extends string>({ value, options, onChange }: SortMenuProps<T>) {
  const current = options.find((o) => o.value === value) || options[0];
  return (
    <ActionMenu
      label="Sort"
      items={options.map((o) => ({ label: o.label, checked: o.value === value, onSelect: () => onChange(o.value) }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Sort: ${current.label}`}
          onClick={toggle}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-fc-ink-3 hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
        >
          {current.label}
          <ChevronDownIcon size={14} strokeWidth={2} />
        </button>
      )}
    />
  );
}

// Danger confirmation dialog from the component sheet ("Delete “POV openers”?").
interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: ReactNode;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = "Delete" }: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="ghost" className="h-9 px-3.5" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" className="h-9 px-3.5" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

// Checklist of library items, used to add items to a collection or references to a project.
interface ItemPickerModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  selectedIds: string[];
  onToggle: (itemId: string, inside: boolean) => void;
}

export function ItemPickerModal({ open, onClose, title, description, selectedIds, onToggle }: ItemPickerModalProps) {
  const { items } = useWorkspace();
  const [query, setQuery] = useState("");
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((i) => `${i.hook} ${i.app} ${i.platform} ${i.format}`.toLowerCase().includes(q)) : items;
  }, [items, query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="md"
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <SearchInput label="Search library" placeholder="Search hooks, apps, platforms" value={query} onChange={(e) => setQuery(e.target.value)} className="mt-1" />
      <div className="-mx-1.5 flex max-h-[min(420px,50vh)] flex-col overflow-y-auto">
        {list.length === 0 && (
          <p className="m-0 flex items-center gap-2 px-2.5 py-4 text-[13px] text-fc-muted">
            <SearchIcon size={14} /> Nothing in your library matches “{query}”.
          </p>
        )}
        {list.map((item) => {
          const checked = selected.has(item.id);
          return (
            <label key={item.id} className={cx("flex min-h-14 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5", checked ? "bg-fc-accent-soft" : "hover:bg-fc-panel")}>
              <Checkbox checked={checked} onChange={() => onToggle(item.id, !checked)} />
              <span aria-hidden="true" className="flex h-11 w-[34px] shrink-0 items-center justify-center rounded-md text-white/90" style={{ background: item.bg }}>
                <PlayIcon size={10} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">“{item.hook}”</span>
                <span className="truncate text-xs text-fc-muted">
                  {item.app} · {item.platform} · {item.format}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </Modal>
  );
}

interface NotFoundStateProps {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}

export function NotFoundState({ icon, title, children, action }: NotFoundStateProps) {
  return (
    <EmptyState icon={icon || <SearchIcon size={24} />} title={title} action={action}>
      {children}
    </EmptyState>
  );
}
