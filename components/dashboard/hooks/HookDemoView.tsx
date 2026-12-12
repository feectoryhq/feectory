"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type SVGProps,
} from "react";
import type { Hook } from "@/types/dashboard";
import { useCatalog } from "../CatalogContext";
import { routes } from "@/libs/dashboard/routes";
import { TopBar } from "../AppShell";
import { Button, Checkbox, IconButton, Modal, PageBody, PageTitle, cx } from "../ui";
import { DownloadIcon, PauseIcon, PlayIcon, VolumeIcon } from "../icons";
import UseInProjectModal, { SavedToast, type SavedProject } from "./UseInProjectModal";
import { writeLastHook } from "./lastHook";

const TRANSITIONS = ["Cut", "Swipe", "Zoom"] as const;
type Transition = (typeof TRANSITIONS)[number];

/** Length and size read from an uploaded video. */
interface VideoMeta {
  secs: number;
  /** e.g. "1080×1920", or "" when unknown. */
  dims: string;
}

/** The app demo the hook is stitched to. */
interface DemoClip extends VideoMeta {
  name: string;
}

const SAMPLE_DEMO: DemoClip = { name: "app-onboarding.mov", secs: 18, dims: "1080×1920" };
const END_CARD_SECS = 2;

function fmt(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function UploadIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...p}>
      <path d="M12 15V4" />
      <path d="M7.5 8.5L12 4l4.5 4.5" />
      <path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

function PhoneIcon(p: SVGProps<SVGSVGElement>) {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false" {...p}>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 18h2" />
    </svg>
  );
}

interface StepHeadingProps {
  id: string;
  n: number;
  children?: ReactNode;
  className?: string;
}

function StepHeading({ id, n, children, className }: StepHeadingProps) {
  return (
    <h2 id={id} className={cx("m-0 flex items-center gap-2 text-sm font-semibold", className)}>
      <span aria-hidden="true" className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-fc-accent text-xs text-white">
        {n}
      </span>
      {children}
    </h2>
  );
}

/* ---------- Step 1: hook picker (radio group with arrow-key navigation) ---------- */

interface HookPickerProps {
  value: string;
  onChange: (id: string) => void;
}

function HookPicker({ value, onChange }: HookPickerProps) {
  const { hooks } = useCatalog();
  const listRef = useRef<HTMLDivElement>(null);

  // Bring the initially selected hook into view inside the scrolling list.
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (list && el) list.scrollTop = Math.max(0, el.offsetTop - 6);
    // Only on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Partial<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const i = hooks.findIndex((h) => h.id === value);
    const next = hooks[(i + step + hooks.length) % hooks.length];
    onChange(next.id);
    listRef.current?.querySelector<HTMLElement>(`[data-hook="${next.id}"]`)?.focus();
  }

  return (
    <div
      ref={listRef}
      role="radiogroup"
      aria-labelledby="hook-step-1"
      onKeyDown={onKeyDown}
      className="relative flex max-h-[430px] flex-col gap-1.5 overflow-y-auto rounded-[14px] border border-fc-line p-1.5"
    >
      {hooks.map((h) => {
        const on = h.id === value;
        return (
          <button
            key={h.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-hook={h.id}
            onClick={() => onChange(h.id)}
            className={cx(
              "flex items-center gap-3 rounded-[10px] border p-2 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
              on ? "border-fc-accent-line bg-fc-accent-soft" : "border-transparent bg-white hover:bg-fc-panel"
            )}
          >
            <span aria-hidden="true" className="inline-flex h-16 w-9 shrink-0 items-center justify-center rounded-[7px] text-[13px] font-semibold text-white" style={{ background: h.bg }}>
              {h.initial}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="text-[13px] font-semibold text-fc-ink">
                {h.character} <span className="font-normal text-fc-muted">· {h.duration}</span>
              </span>
              <span className="text-[13px] leading-[18px] text-fc-ink-2">“{h.line}”</span>
            </span>
            <span
              aria-hidden="true"
              className={cx("box-border h-[18px] w-[18px] shrink-0 rounded-full", on ? "border-[5px] border-fc-accent" : "border-[1.5px] border-[#C4C4CC]")}
            />
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Step 2: app demo upload ---------- */

function readVideoMeta(file: File): Promise<VideoMeta> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    const done = (meta: VideoMeta) => {
      URL.revokeObjectURL(url);
      resolve(meta);
    };
    v.preload = "metadata";
    v.muted = true;
    v.onloadedmetadata = () => {
      const secs = Number.isFinite(v.duration) && v.duration > 0 ? Math.max(1, Math.round(v.duration)) : SAMPLE_DEMO.secs;
      done({ secs, dims: v.videoWidth ? `${v.videoWidth}×${v.videoHeight}` : "" });
    };
    v.onerror = () => done({ secs: SAMPLE_DEMO.secs, dims: "" });
    v.src = url;
  });
}

interface DemoUploadProps {
  demo: DemoClip;
  onChange: (demo: DemoClip) => void;
}

function DemoUpload({ demo, onChange }: DemoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  async function take(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setError("That file isn't a video. Use an MP4 or MOV screen recording.");
      return;
    }
    setError("");
    const meta = await readVideoMeta(file);
    onChange({ name: file.name, ...meta });
  }

  return (
    <section aria-labelledby="hook-step-2" className="flex flex-col gap-2.5">
      <StepHeading id="hook-step-2" n={2}>
        Upload your app demo
      </StepHeading>
      <div className="flex items-center gap-3 rounded-xl border border-fc-line p-3">
        <span aria-hidden="true" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-fc-accent-tint text-fc-accent">
          <PhoneIcon />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-medium">{demo.name}</span>
          <span className="text-xs text-fc-muted">
            {fmt(demo.secs)}
            {demo.dims && ` · ${demo.dims}`}
          </span>
        </span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="h-8 shrink-0 rounded-lg px-2.5 text-[13px] font-medium text-fc-accent hover:bg-fc-accent-soft focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent"
        >
          Replace
        </button>
      </div>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          take(e.dataTransfer.files?.[0]);
        }}
        className={cx(
          "relative flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-3 text-center text-[13px] font-medium text-fc-ink-3 transition-colors focus-within:ring-2 focus-within:ring-fc-accent",
          dragging ? "border-fc-accent bg-fc-accent-soft" : "border-[#D0D0D8] bg-fc-panel hover:bg-fc-chip"
        )}
      >
        <UploadIcon className="shrink-0 text-fc-accent" />
        Drop a screen recording, MP4 or MOV
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          className="sr-only"
          onChange={(e) => {
            take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {error && (
        <p role="alert" className="m-0 text-xs text-fc-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/* ---------- Step 3: preview with simulated playback ---------- */

function demoLayerStyle(transition: Transition, showing: boolean): CSSProperties {
  if (transition === "Swipe") return { transform: showing ? "translateX(0)" : "translateX(100%)" };
  if (transition === "Zoom") return { transform: showing ? "scale(1)" : "scale(1.18)", opacity: showing ? 1 : 0 };
  return { opacity: showing ? 1 : 0 };
}

interface PreviewProps {
  hook: Hook;
  demo: DemoClip;
  transition: Transition;
  captions: boolean;
  music: boolean;
  endCard: string;
  /** Playhead position in seconds. */
  t: number;
  total: number;
  playing: boolean;
  onToggle: () => void;
  onSeek: (secs: number) => void;
}

function Preview({ hook, demo, transition, captions, music, endCard, t, total, playing, onToggle, onSeek }: PreviewProps) {
  const inDemo = t >= hook.secs && t > 0;
  const showEndCard = Boolean(endCard.trim()) && t >= total - END_CARD_SECS && t > 0;
  const trackRef = useRef<HTMLDivElement>(null);

  function seekFromPointer(e: PointerEvent<HTMLDivElement>) {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    onSeek(((e.clientX - rect.left) / rect.width) * total);
  }

  function onTrackKey(e: KeyboardEvent<HTMLDivElement>) {
    const map: Record<string, number> = { ArrowRight: t + 1, ArrowUp: t + 1, ArrowLeft: t - 1, ArrowDown: t - 1, Home: 0, End: total };
    if (!(e.key in map)) return;
    e.preventDefault();
    onSeek(map[e.key]);
  }

  return (
    <section aria-labelledby="hook-step-3" className="flex min-w-0 flex-[1_1_320px] flex-col items-center gap-3.5">
      <StepHeading id="hook-step-3" n={3} className="self-start">
        Preview
      </StepHeading>
      <div className="relative w-full max-w-[300px] overflow-hidden rounded-[18px]" style={{ aspectRatio: "9 / 16", background: hook.bg }}>
        {/* Hook layer */}
        <span className="absolute left-3 top-3 z-10 inline-flex h-[22px] items-center rounded-full bg-white/[0.92] px-2 text-[11px] font-semibold text-fc-ink">
          {inDemo ? "Your demo" : `Hook · ${hook.character}`}
        </span>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[38%] -ml-[38px] -mt-[38px] flex h-[76px] w-[76px] items-center justify-center rounded-full border border-white/35 bg-white/[0.14] text-[26px] font-semibold text-white"
        >
          {hook.initial}
        </span>
        {captions && <span className="absolute bottom-[74px] left-[18px] right-[18px] text-center text-lg font-semibold leading-6 text-white">“{hook.line}”</span>}

        {/* Demo layer, revealed with the chosen transition */}
        <div
          aria-hidden={!inDemo}
          className={cx(
            "absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#E7E7F0] px-6 text-center motion-reduce:transition-none",
            transition !== "Cut" && "transition-[transform,opacity] duration-300 ease-out"
          )}
          style={demoLayerStyle(transition, inDemo)}
        >
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-fc-accent shadow-[0_4px_12px_rgba(23,23,40,0.06)]">
            <PhoneIcon width={24} height={24} />
          </span>
          <span className="text-sm font-semibold text-[#2A2A33]">Your demo</span>
          <span className="max-w-full truncate text-xs text-[#5F5F6B]">{demo.name}</span>
        </div>

        {showEndCard && (
          <div className="absolute inset-x-4 bottom-[64px] z-10 rounded-xl bg-white/95 px-4 py-3 text-center text-[15px] font-semibold text-fc-ink shadow-fc-pop">
            {endCard}
          </div>
        )}

        {/* Player bar */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-2.5 bg-[rgba(10,10,16,0.55)] px-3.5 py-3 text-white">
          <button
            type="button"
            onClick={onToggle}
            aria-label={playing ? "Pause preview" : "Play preview"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white"
          >
            {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
          </button>
          <span className="text-xs tabular-nums">
            {fmt(t)} / {fmt(total)}
          </span>
          {music && (
            <span className="ml-auto inline-flex items-center gap-1 text-xs text-white/85">
              <VolumeIcon size={14} />
              Music
            </span>
          )}
        </div>
      </div>

      <div className="flex w-full max-w-[420px] flex-col gap-1.5">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Preview position"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.floor(t)}
          aria-valuetext={`${fmt(t)} of ${fmt(total)}`}
          onKeyDown={onTrackKey}
          onPointerDown={(e) => {
            seekFromPointer(e);
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => e.buttons === 1 && seekFromPointer(e)}
          className="relative flex h-10 cursor-pointer touch-none select-none gap-[3px] rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent focus-visible:ring-offset-2"
        >
          <div className="flex min-w-[56px] flex-col justify-center rounded-l-lg rounded-r-[3px] bg-fc-accent px-2.5 text-white" style={{ flex: hook.secs }}>
            <span className="text-[11px] font-semibold">Hook</span>
            <span className="text-[11px] opacity-[0.85]">{hook.duration}</span>
          </div>
          <div className="flex min-w-0 flex-col justify-center rounded-l-[3px] rounded-r-lg bg-[#E7E7F0] px-2.5 text-[#2A2A33]" style={{ flex: demo.secs }}>
            <span className="truncate text-[11px] font-semibold">Your demo</span>
            <span className="text-[11px] text-[#5F5F6B]">{fmt(demo.secs)}</span>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-1 -top-1 w-0.5 -translate-x-1/2 rounded-xs bg-fc-ink" style={{ left: `${(t / total) * 100}%` }} />
        </div>
        <span className="text-xs text-fc-muted">
          {transition} on beat · total {fmt(total)}
        </span>
      </div>
    </section>
  );
}

/* ---------- Options panel ---------- */

interface TransitionPickerProps {
  value: Transition;
  onChange: (value: Transition) => void;
}

function TransitionPicker({ value, onChange }: TransitionPickerProps) {
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Partial<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const step = steps[e.key];
    if (!step) return;
    e.preventDefault();
    const next = TRANSITIONS[(TRANSITIONS.indexOf(value) + step + TRANSITIONS.length) % TRANSITIONS.length];
    onChange(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
  }
  return (
    <div role="radiogroup" aria-labelledby="hook-transition" onKeyDown={onKeyDown} className="flex gap-0.5 rounded-[10px] bg-fc-skel-2 p-[3px]">
      {TRANSITIONS.map((tr) => {
        const on = tr === value;
        return (
          <button
            key={tr}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-value={tr}
            onClick={() => onChange(tr)}
            className={cx(
              "h-8 flex-1 rounded-lg border text-[13px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent",
              on ? "border-fc-field bg-white text-fc-ink" : "border-transparent bg-transparent text-[#5F5F6B] hover:text-fc-ink"
            )}
          >
            {tr}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Page ---------- */

export default function HookDemoView({ initialHookId }: { initialHookId: string }) {
  const [hookId, setHookId] = useState(initialHookId);
  const { hooks, getHook } = useCatalog();
  const hook = getHook(hookId) || hooks[0];
  const [demo, setDemo] = useState<DemoClip>(SAMPLE_DEMO);
  const [transition, setTransition] = useState<Transition>("Cut");
  const [captions, setCaptions] = useState(true);
  const [music, setMusic] = useState(false);
  const [endCard, setEndCard] = useState("Try it free");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<SavedProject | null>(null);
  const tRef = useRef(0);

  const total = hook.secs + demo.secs;

  const seek = useCallback(
    (value: number) => {
      const next = Math.min(Math.max(0, value), total);
      tRef.current = next;
      setT(next);
    },
    [total]
  );

  useEffect(() => {
    writeLastHook(hookId);
  }, [hookId]);

  // A new hook or demo restarts the preview.
  useEffect(() => {
    setPlaying(false);
    seek(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hookId, demo]);

  // Simulated playback: advance the playhead in real time while playing.
  useEffect(() => {
    if (!playing) return undefined;
    let raf: number;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(tRef.current + (now - last) / 1000, total);
      last = now;
      tRef.current = next;
      setT(next);
      if (next >= total) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, total]);

  function togglePlay() {
    if (playing) return setPlaying(false);
    if (tRef.current >= total) seek(0);
    setPlaying(true);
  }

  function pickHook(id: string) {
    if (id === hookId) return;
    setHookId(id);
    // Keep the URL shareable without remounting the page (and losing the options).
    window.history.replaceState(null, "", routes.hook(id));
  }

  const openProject = useCallback(() => {
    setPlaying(false);
    setProjectOpen(true);
  }, []);
  const closeProject = useCallback(() => setProjectOpen(false), []);
  const openExport = useCallback(() => {
    setPlaying(false);
    setExportOpen(true);
  }, []);
  const closeExport = useCallback(() => setExportOpen(false), []);
  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <>
      <TopBar
        crumbs={[{ label: "Hooks", href: routes.hooks }, { label: "Demo mode" }]}
        action={
          <>
            <Button onClick={openProject}>
              Save to project
            </Button>
            <Button variant="primary" onClick={openExport}>
              <DownloadIcon size={16} />
              Export MP4
            </Button>
          </>
        }
        mobileAction={
          <div className="flex items-center gap-2">
            <IconButton label="Export MP4" onClick={openExport}>
              <DownloadIcon size={18} />
            </IconButton>
            <Button variant="primary" onClick={openProject}>
              Save to project
            </Button>
          </div>
        }
      />
      <PageBody>
        <div className="flex flex-col gap-6">
          <PageTitle accent="mode" description="Pick a hook, add your app demo, and preview them stitched together.">
            Demo
          </PageTitle>

          <div className="flex flex-wrap items-start gap-8">
            <div className="flex w-full min-w-0 flex-col gap-5 md:w-auto md:max-w-[360px] md:flex-[1_1_300px]">
              <section aria-labelledby="hook-step-1" className="flex flex-col gap-2.5">
                <StepHeading id="hook-step-1" n={1}>
                  Pick a hook
                </StepHeading>
                <HookPicker value={hook.id} onChange={pickHook} />
              </section>
              <DemoUpload demo={demo} onChange={setDemo} />
            </div>

            <Preview
              hook={hook}
              demo={demo}
              transition={transition}
              captions={captions}
              music={music}
              endCard={endCard}
              t={t}
              total={total}
              playing={playing}
              onToggle={togglePlay}
              onSeek={seek}
            />

            <aside aria-labelledby="hook-options" className="flex w-full flex-col gap-[18px] rounded-[14px] border border-fc-line bg-fc-panel p-[18px] md:w-auto md:min-w-[220px] md:flex-[0_1_260px]">
              <h2 id="hook-options" className="m-0 text-sm font-semibold">
                Options
              </h2>
              <div className="flex flex-col gap-2">
                <span id="hook-transition" className="text-xs font-medium text-fc-ink-3">
                  Transition
                </span>
                <TransitionPicker value={transition} onChange={setTransition} />
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-fc-ink">
                Burn-in captions
                <Checkbox checked={captions} onChange={(e) => setCaptions(e.target.checked)} />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-fc-ink">
                Background music
                <Checkbox checked={music} onChange={(e) => setMusic(e.target.checked)} />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-medium text-fc-ink-3">
                End card text
                <input value={endCard} onChange={(e) => setEndCard(e.target.value)} maxLength={60} className="h-9 w-full rounded-[9px] border border-fc-field bg-white px-2.5 text-[13px] font-normal text-fc-ink focus:border-fc-accent focus:shadow-fc-focus focus:outline-hidden" />
              </label>
            </aside>
          </div>
        </div>
      </PageBody>

      <UseInProjectModal
        open={projectOpen}
        onClose={closeProject}
        field="hookIds"
        refId={hook.id}
        title="Save to project"
        description={`Add ${hook.character}’s hook, “${hook.line}”, to one of your projects.`}
        onSaved={setToast}
      />

      <Modal
        open={exportOpen}
        onClose={closeExport}
        title="Export MP4"
        description="Rendering isn’t connected in this workspace yet. This is what the export will contain."
        footer={
          <>
            <Button onClick={closeExport}>Close</Button>
            <Button
              variant="primary"
              onClick={() => {
                closeExport();
                openProject();
              }}
            >
              Save to project
            </Button>
          </>
        }
      >
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl border border-fc-line bg-fc-panel p-3.5 text-[13px]">
          <dt className="text-fc-muted">Hook</dt>
          <dd className="m-0 truncate">
            {hook.character} · {hook.duration}
          </dd>
          <dt className="text-fc-muted">App demo</dt>
          <dd className="m-0 truncate">
            {demo.name} · {fmt(demo.secs)}
          </dd>
          <dt className="text-fc-muted">Transition</dt>
          <dd className="m-0">{transition}</dd>
          <dt className="text-fc-muted">Captions</dt>
          <dd className="m-0">{captions ? "Burned in" : "Off"}</dd>
          <dt className="text-fc-muted">Music</dt>
          <dd className="m-0">{music ? "On" : "Off"}</dd>
          <dt className="text-fc-muted">End card</dt>
          <dd className="m-0 truncate">{endCard.trim() || "None"}</dd>
          <dt className="text-fc-muted">Length</dt>
          <dd className="m-0 tabular-nums">{fmt(total)} · 1080×1920</dd>
        </dl>
      </Modal>

      <SavedToast toast={toast} onDismiss={dismissToast} />
    </>
  );
}
