"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import type { LibraryItem, ProjectBrief, Workspace } from "@/types/dashboard";
import { routes } from "@/libs/dashboard/routes";
import { BRIEF_FIELDS } from "@/libs/dashboard/project-data";
import { cx, useOutsideClose } from "../ui";
import { CheckIcon } from "../icons";
import { BulletListIcon, ChainIcon } from "../collections/icons";

/* ---------- Light markdown: **bold**, _italic_, [text](url), @[label](itemId), "- " bullets, "# " headings ---------- */

type GetItem = Workspace["getItem"];
type BriefKey = keyof ProjectBrief;

const INLINE = /@\[([^\]]+)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|_([^_]+)_/g;

// Keeps link/mention clicks from moving focus into the field (which would switch it to editing).
const keepFocus = (e: MouseEvent<Element>) => e.preventDefault();

function renderInline(text: string, getItem: GetItem): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  INLINE.lastIndex = 0;
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const key = `${m.index}`;
    if (m[1]) {
      const item = getItem(m[2]);
      out.push(
        item ? (
          <Link key={key} href={routes.item(m[2])} onMouseDown={keepFocus} className="rounded-md bg-fc-accent-tint px-1.5 py-px font-medium text-fc-accent no-underline hover:text-fc-accent-hover">
            @{m[1]}
          </Link>
        ) : (
          <span key={key} className="rounded-md bg-fc-chip px-1.5 py-px font-medium text-fc-muted">
            @{m[1]}
          </span>
        )
      );
    } else if (m[3]) {
      const safe = /^https?:\/\//i.test(m[4]);
      out.push(
        safe ? (
          <a key={key} href={m[4]} target="_blank" rel="noopener noreferrer" onMouseDown={keepFocus} className="font-medium text-fc-accent underline decoration-fc-accent-line underline-offset-2 hover:text-fc-accent-hover">
            {m[3]}
          </a>
        ) : (
          <span key={key}>{m[3]}</span>
        )
      );
    } else if (m[5]) {
      out.push(
        <strong key={key} className="font-semibold">
          {m[5]}
        </strong>
      );
    } else if (m[6]) {
      out.push(<em key={key}>{m[6]}</em>);
    }
    last = INLINE.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

interface Bullet {
  text: string;
  key: number;
}

type Block = { type: "ul"; items: Bullet[]; key: number } | { type: "h" | "p"; text: string; key: number };

export function RichText({ text, getItem }: { text: string; getItem: GetItem }) {
  const blocks: Block[] = [];
  let bullets: Bullet[] | null = null;
  text.split("\n").forEach((line, i) => {
    if (/^- /.test(line)) {
      if (!bullets) {
        bullets = [];
        blocks.push({ type: "ul", items: bullets, key: i });
      }
      bullets.push({ text: line.slice(2), key: i });
      return;
    }
    bullets = null;
    if (/^#{1,3} /.test(line)) blocks.push({ type: "h", text: line.replace(/^#{1,3} /, ""), key: i });
    else if (line.trim()) blocks.push({ type: "p", text: line, key: i });
  });
  return (
    <div className="flex flex-col gap-1">
      {blocks.map((b) =>
        b.type === "ul" ? (
          <ul key={b.key} className="m-0 flex list-disc flex-col gap-1 pl-5">
            {b.items.map((li) => (
              <li key={li.key}>{renderInline(li.text, getItem)}</li>
            ))}
          </ul>
        ) : b.type === "h" ? (
          <p key={b.key} className="m-0 text-[15px] font-semibold text-fc-ink">
            {renderInline(b.text, getItem)}
          </p>
        ) : (
          <p key={b.key} className="m-0">
            {renderInline(b.text, getItem)}
          </p>
        )
      )}
    </div>
  );
}

/* ---------- Text transforms used by the toolbar ---------- */

interface TextSelection {
  start: number;
  end: number;
}

/** The field's text and selection, before or after a toolbar action. */
interface TextState extends TextSelection {
  text: string;
}

type Transform = (state: TextState) => TextState;

function wrap(marker: string, placeholder: string): Transform {
  return ({ text, start, end }) => {
    const sel = text.slice(start, end) || placeholder;
    const next = text.slice(0, start) + marker + sel + marker + text.slice(end);
    return { text: next, start: start + marker.length, end: start + marker.length + sel.length };
  };
}

function toggleLinePrefix(prefix: string, pattern: RegExp): Transform {
  return ({ text, start, end }) => {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const nl = text.indexOf("\n", end);
    const lineEnd = nl === -1 ? text.length : nl;
    const lines = text.slice(lineStart, lineEnd).split("\n");
    const allOn = lines.every((l) => pattern.test(l));
    const changed = lines.map((l) => (allOn ? l.replace(pattern, "") : pattern.test(l) ? l : prefix + l)).join("\n");
    const next = text.slice(0, lineStart) + changed + text.slice(lineEnd);
    return { text: next, start: lineStart, end: lineStart + changed.length };
  };
}

const TRANSFORMS = {
  heading: toggleLinePrefix("# ", /^#{1,3} /),
  bold: wrap("**", "bold text"),
  italic: wrap("_", "italic text"),
  bullets: toggleLinePrefix("- ", /^- /),
  link: ({ text, start, end }) => {
    const label = text.slice(start, end) || "link text";
    const insert = `[${label}](https://)`;
    const urlStart = start + label.length + 3;
    return { text: text.slice(0, start) + insert + text.slice(end), start: urlStart, end: urlStart + 8 };
  },
} satisfies Record<string, Transform>;

function mention(item: LibraryItem): Transform {
  return ({ text, start, end }) => {
    const label = `${item.app} ${item.hook.split(" ").slice(0, 3).join(" ")}`.replace(/[[\]()]/g, "");
    const before = text.slice(0, start);
    const pad = before && !/\s$/.test(before) ? " " : "";
    const insert = `${pad}@[${label}](${item.id}) `;
    const caret = start + insert.length;
    return { text: before + insert + text.slice(end), start: caret, end: caret };
  };
}

/* ---------- One editable field ---------- */

// Shows the formatted text; focusing or clicking it swaps in a textarea. Saves on
// blur and while typing (debounced), so the brief autosaves like the design.
/** What the toolbar can do to a field. */
interface FieldApi {
  apply: (transform: Transform) => void;
}

interface RichFieldProps {
  fieldKey: BriefKey;
  value: string;
  placeholder: string;
  labelledBy: string;
  getItem: GetItem;
  onCommit: (key: BriefKey, text: string) => void;
  onDirty: () => void;
  register: (key: BriefKey, api: FieldApi) => void;
  onMount: (key: BriefKey, api: FieldApi) => void;
  className?: string;
}

function RichField({ fieldKey, value, placeholder, labelledBy, getItem, onCommit, onDirty, register, onMount, className }: RichFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const pendingSel = useRef<TextSelection | null>(null);
  const lastSel = useRef<TextSelection | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  // Autosave while typing.
  useEffect(() => {
    if (!editing || draft === value) return undefined;
    const t = setTimeout(() => onCommit(fieldKey, draft), 700);
    return () => clearTimeout(t);
  }, [draft, editing, value, fieldKey, onCommit]);

  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
    if (pendingSel.current) {
      ta.focus();
      ta.setSelectionRange(pendingSel.current.start, pendingSel.current.end);
      pendingSel.current = null;
    }
  });

  const apply = useCallback(
    (transform: Transform) => {
      const ta = taRef.current;
      const text = ta ? ta.value : draftRef.current;
      const sel = ta ? { start: ta.selectionStart, end: ta.selectionEnd } : lastSel.current || { start: text.length, end: text.length };
      const next = transform({ text, ...sel });
      setDraft(next.text);
      onDirty();
      pendingSel.current = { start: next.start, end: next.end };
      setEditing(true);
    },
    [onDirty]
  );

  const api = useRef<FieldApi>({ apply });
  api.current.apply = apply;

  useEffect(() => {
    onMount(fieldKey, api.current);
  }, [onMount, fieldKey]);

  function startEdit() {
    if (editing) return;
    register(fieldKey, api.current);
    pendingSel.current = lastSel.current || { start: draft.length, end: draft.length };
    setEditing(true);
  }

  function finish() {
    const ta = taRef.current;
    if (ta) lastSel.current = { start: ta.selectionStart, end: ta.selectionEnd };
    setEditing(false);
    onCommit(fieldKey, draftRef.current);
  }

  const shared = "-mx-2 block w-[calc(100%+16px)] rounded-lg px-2 py-0.5";

  if (editing) {
    return (
      <textarea
        ref={taRef}
        rows={1}
        value={draft}
        aria-labelledby={labelledBy}
        placeholder={placeholder}
        onFocus={() => register(fieldKey, api.current)}
        onChange={(e) => {
          setDraft(e.target.value);
          onDirty();
        }}
        onBlur={finish}
        onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
        className={cx(shared, "resize-none overflow-hidden border-0 bg-fc-panel text-[15px] leading-6 text-fc-ink outline-hidden ring-2 ring-fc-accent-tint placeholder:text-fc-faint focus:ring-fc-accent-line", className)}
      />
    );
  }

  return (
    <div
      role="textbox"
      aria-multiline="true"
      aria-labelledby={labelledBy}
      tabIndex={0}
      onFocus={(e) => e.target === e.currentTarget && startEdit()}
      onClick={startEdit}
      className={cx(shared, "min-h-7 cursor-text transition-colors hover:bg-fc-panel focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent", className)}
    >
      {value.trim() ? <RichText text={value} getItem={getItem} /> : <span className="text-fc-faint">{placeholder}</span>}
    </div>
  );
}

/* ---------- Toolbar ---------- */

interface ToolButtonProps {
  label: string;
  onAct: () => void;
  className?: string;
  children?: ReactNode;
}

function ToolButton({ label, onAct, className, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onMouseDown={keepFocus}
      onClick={onAct}
      className={cx(
        "inline-flex h-8 min-w-8 items-center justify-center rounded-lg text-fc-ink-2 transition-colors hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
        className
      )}
    >
      {children}
    </button>
  );
}

interface ReferenceMenuProps {
  references: LibraryItem[];
  onPick: (item: LibraryItem) => void;
}

function ReferenceMenu({ references, onPick }: ReferenceMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClose(ref, close, open);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Mention a reference"
        aria-haspopup="menu"
        aria-expanded={open}
        onMouseDown={keepFocus}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-medium text-fc-accent transition-colors hover:bg-fc-accent-soft focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
          open && "bg-fc-accent-soft"
        )}
      >
        @ Reference
      </button>
      {open && (
        <div role="menu" aria-label="References" className="absolute right-0 top-full z-30 mt-2 max-h-72 w-[280px] max-w-[calc(100vw-48px)] overflow-y-auto rounded-[14px] border border-fc-field bg-white p-1.5 shadow-fc-pop">
          {references.length === 0 && <p className="m-0 px-2.5 py-2 text-[13px] text-fc-muted">Add references to this project first.</p>}
          {references.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onMouseDown={keepFocus}
              onClick={() => {
                close();
                onPick(item);
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left hover:bg-fc-chip focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
            >
              <span aria-hidden="true" className="h-8 w-[22px] shrink-0 rounded-[5px]" style={{ background: item.bg }} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] font-medium text-fc-ink">{item.hook}</span>
                <span className="truncate text-xs text-fc-muted">
                  {item.app} · {item.platform}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Brief section ---------- */

interface BriefEditorProps {
  brief: ProjectBrief;
  references: LibraryItem[];
  getItem: GetItem;
  onSave: (key: BriefKey, text: string) => void;
}

type SaveStatus = "idle" | "saving" | "saved";

export default function BriefEditor({ brief, references, getItem, onSave }: BriefEditorProps) {
  const uid = useId();
  const active = useRef<{ key: BriefKey; api: FieldApi | null }>({ key: "goal", api: null });
  const fields = useRef<Partial<Record<BriefKey, FieldApi>>>({});
  const [status, setStatus] = useState<SaveStatus>("idle");

  const register = useCallback((key: BriefKey, api: FieldApi) => {
    fields.current[key] = api;
    active.current = { key, api };
  }, []);

  // Every field registers on mount; the toolbar acts on the last focused one (Goal until then).
  const onMount = useCallback((key: BriefKey, api: FieldApi) => {
    fields.current[key] = api;
  }, []);

  const onDirty = useCallback(() => setStatus("saving"), []);

  const onCommit = useCallback(
    (key: BriefKey, text: string) => {
      if (text !== (brief[key] || "")) onSave(key, text);
      setStatus((s) => (s === "idle" ? "idle" : "saved"));
    },
    [brief, onSave]
  );

  function act(transform: Transform) {
    const api = active.current.api || fields.current[active.current.key];
    if (api) api.apply(transform);
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="min-w-0 flex-[2_1_480px] overflow-hidden rounded-2xl border border-fc-line bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-fc-line px-5 py-3.5">
        <h2 id={`${uid}-title`} className="m-0 text-base font-semibold">
          Brief
        </h2>
        <span role="status" className="inline-flex items-center gap-1.5 text-xs text-fc-muted">
          {status === "saving" ? (
            "Saving…"
          ) : (
            <>
              <CheckIcon size={14} className="text-[#2E9E5B]" />
              {status === "saved" ? "Saved just now" : "All changes saved"}
            </>
          )}
        </span>
      </div>
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-fc-line-soft bg-fc-panel px-3 py-1.5">
        <ToolButton label="Heading" onAct={() => act(TRANSFORMS.heading)} className="w-8 text-[13px] font-semibold">
          H
        </ToolButton>
        <ToolButton label="Bold" onAct={() => act(TRANSFORMS.bold)} className="w-8 text-sm font-bold">
          B
        </ToolButton>
        <ToolButton label="Italic" onAct={() => act(TRANSFORMS.italic)} className="w-8 font-serif text-sm font-medium italic">
          I
        </ToolButton>
        <span aria-hidden="true" className="mx-1.5 h-[18px] w-px bg-fc-field" />
        <ToolButton label="Bulleted list" onAct={() => act(TRANSFORMS.bullets)} className="w-8">
          <BulletListIcon size={16} />
        </ToolButton>
        <ToolButton label="Link" onAct={() => act(TRANSFORMS.link)} className="w-8">
          <ChainIcon size={16} />
        </ToolButton>
        <ReferenceMenu references={references} onPick={(item) => act(mention(item))} />
      </div>
      <div className="flex flex-col gap-[18px] px-5 pb-7 pt-6 text-[15px] leading-6 text-[#2A2A33] sm:px-7">
        <div className="grid grid-cols-1 gap-x-5 gap-y-1 sm:grid-cols-[120px_minmax(0,1fr)] sm:gap-y-3">
          {BRIEF_FIELDS.map((f) => (
            <Fragment key={f.key}>
              <span id={`${uid}-${f.key}`} className="pt-1 text-[13px] font-medium text-fc-muted max-sm:pt-3 max-sm:first:pt-0">
                {f.label}
              </span>
              <RichField
                fieldKey={f.key}
                value={brief[f.key] || ""}
                placeholder={f.placeholder}
                labelledBy={`${uid}-${f.key}`}
                getItem={getItem}
                onCommit={onCommit}
                onDirty={onDirty}
                register={register}
                onMount={onMount}
              />
            </Fragment>
          ))}
        </div>
        <div aria-hidden="true" className="h-px bg-fc-line-soft" />
        <div className="flex flex-col gap-2">
          <span id={`${uid}-deliverables`} className="text-[13px] font-semibold text-fc-ink">
            Deliverables
          </span>
          <RichField
            fieldKey="deliverables"
            value={brief.deliverables || ""}
            placeholder="- One deliverable per line"
            labelledBy={`${uid}-deliverables`}
            getItem={getItem}
            onCommit={onCommit}
            onDirty={onDirty}
            register={register}
            onMount={onMount}
          />
        </div>
      </div>
    </section>
  );
}
