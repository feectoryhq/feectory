"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { hasMediaVariant, mediaPath } from "@/libs/catalog/media";
import type { LibraryItem } from "@/types/dashboard";
import { cx } from "../ui";
import { PauseIcon, PlayIcon, VolumeIcon } from "../icons";
import { formatTime } from "../Timeline";
import { ExitFullscreenIcon, FullscreenIcon, MuteIcon } from "./icons";

export interface Playback {
  time: number;
  playing: boolean;
  toggle: () => void;
  seek: (seconds: number) => void;
}

// Simulated playback, for items without a hosted video (the demo catalog):
// a clock advances a playhead over `duration` seconds while playing.
export function usePlayback(duration: number): Playback {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return undefined;
    let raf: number;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setTime((t) => Math.min(duration, t + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);

  useEffect(() => {
    if (playing && time >= duration) setPlaying(false);
  }, [playing, time, duration]);

  const toggle = useCallback(() => {
    if (!playing && time >= duration) setTime(0);
    setPlaying((p) => !p);
  }, [playing, time, duration]);

  const seek = useCallback((t: number) => setTime(Math.min(duration, Math.max(0, t))), [duration]);

  return { time, playing, toggle, seek };
}

/** Playback driven by a real <video> element, plus the length it reports once loaded. */
export function useVideoPlayback(video: HTMLVideoElement | null, fallbackDuration: number): Playback & { duration: number } {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(fallbackDuration);

  useEffect(() => {
    if (!video) return undefined;
    const sync = () => setTime(video.currentTime);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onMeta = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) setDuration(video.duration);
    };
    const onReset = () => {
      setTime(0);
      setPlaying(false);
    };
    onMeta();
    const events: [string, () => void][] = [
      ["timeupdate", sync],
      ["seeked", sync],
      ["play", onPlay],
      ["pause", onPause],
      ["ended", onPause],
      ["loadedmetadata", onMeta],
      ["durationchange", onMeta],
      ["emptied", onReset],
    ];
    events.forEach(([name, fn]) => video.addEventListener(name, fn));
    return () => events.forEach(([name, fn]) => video.removeEventListener(name, fn));
  }, [video]);

  // timeupdate fires a few times a second; follow the frame clock while playing so the timeline moves smoothly.
  useEffect(() => {
    if (!video || !playing) return undefined;
    let raf: number;
    const tick = () => {
      setTime(video.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [video, playing]);

  const toggle = useCallback(() => {
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }, [video]);

  const seek = useCallback(
    (t: number) => {
      if (!video) return;
      const end = Number.isFinite(video.duration) ? video.duration : duration;
      video.currentTime = Math.min(end, Math.max(0, t));
      setTime(video.currentTime);
    },
    [video, duration],
  );

  return { time, playing, toggle, seek, duration };
}

interface SeekBarProps {
  time: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

function SeekBar({ time, duration, onSeek }: SeekBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const pct = duration ? Math.min(100, (time / duration) * 100) : 0;

  function seekToPointer(e: PointerEvent<HTMLDivElement>) {
    const r = trackRef.current!.getBoundingClientRect();
    onSeek(((e.clientX - r.left) / r.width) * duration);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 };
    const step = steps[e.key];
    if (step) onSeek(time + step);
    else if (e.key === "Home") onSeek(0);
    else if (e.key === "End") onSeek(duration);
    else return;
    e.preventDefault();
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(time)}
      aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        seekToPointer(e);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seekToPointer(e)}
      className="-my-2 cursor-pointer touch-none rounded-sm py-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80"
    >
      <div ref={trackRef} className="relative h-1 rounded-sm bg-white/30">
        <div className="absolute inset-y-0 left-0 rounded-sm bg-white" style={{ width: `${pct}%` }} />
        <div className="absolute top-1/2 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-white" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}

const ctrlBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-white/80";

interface VideoPlayerProps {
  item: LibraryItem;
  duration: number;
  playback: Playback;
  subtitle?: string;
  className?: string;
  /** Receives the <video> element when the item has a hosted video, so the page can drive playback from it. */
  videoRef?: (video: HTMLVideoElement | null) => void;
}

// The platform's own player, for items the catalog embeds instead of hosting.
function EmbedFrame({ item, embedUrl, className }: { item: LibraryItem; embedUrl: string; className?: string }) {
  return (
    <div className={cx("relative w-full overflow-hidden rounded-2xl bg-black", className)} style={{ aspectRatio: "9 / 16" }}>
      <iframe
        src={embedUrl}
        title={`${item.app} on ${item.platform}`}
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
        loading="lazy"
      />
    </div>
  );
}

// 9:16 player frame with the on-screen caption (or the hosted video), live subtitle line and controls.
export default function VideoPlayer({ item, duration, playback, subtitle, className, videoRef }: VideoPlayerProps) {
  const { time, playing, toggle, seek } = playback;
  const frameRef = useRef<HTMLDivElement>(null);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const hosted = item.media?.type === "hosted";

  const attachVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      setVideo(el);
      videoRef?.(el);
    },
    [videoRef],
  );

  useEffect(() => {
    if (video) video.muted = muted;
  }, [video, muted]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else frameRef.current?.requestFullscreen?.().catch(() => {});
  }

  if (item.media?.type === "embed") return <EmbedFrame item={item} embedUrl={item.media.embedUrl} className={className} />;

  return (
    <div
      ref={frameRef}
      className={cx("relative w-full overflow-hidden", !fullscreen && "rounded-2xl", className)}
      style={{ aspectRatio: fullscreen ? undefined : "9 / 16", background: item.bg }}
    >
      {hosted && (
        <video
          ref={attachVideo}
          src={mediaPath(item.id, "video")}
          poster={hasMediaVariant(item, "poster") ? mediaPath(item.id, "poster") : undefined}
          playsInline
          preload="metadata"
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 h-full w-full bg-black object-contain"
        />
      )}
      {/* The whole frame toggles playback, like a native player (the control button is the accessible one). */}
      <button type="button" onClick={toggle} aria-hidden="true" tabIndex={-1} className="absolute inset-0 h-full w-full cursor-pointer focus:outline-hidden" />
      {!hosted && (
        <span className="pointer-events-none absolute left-6 right-6 top-[16%] text-center text-[21px] font-semibold leading-7 tracking-[-0.01em] text-white md:left-7 md:right-7 md:text-[22px] md:leading-[29px]">
          {item.caption}
        </span>
      )}
      {!playing && (
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[52%] -ml-7 -mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-white/[0.92] text-fc-ink">
          <PlayIcon size={20} />
        </span>
      )}
      {subtitle && (
        <span className="pointer-events-none absolute bottom-[92px] left-1/2 max-w-[calc(100%-32px)] -translate-x-1/2 truncate rounded-lg bg-black/55 px-2.5 py-1.5 text-sm font-medium text-white md:bottom-28">
          {subtitle}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 bg-[rgba(10,10,16,0.55)] px-4 py-3.5 md:gap-2.5 md:pb-4">
        <SeekBar time={time} duration={duration} onSeek={seek} />
        <div className="flex items-center gap-3 text-white">
          <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={cx(ctrlBtn, "-ml-1.5 md:ml-0")}>
            {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
          </button>
          <span className="text-xs tabular-nums md:text-[13px]">
            {formatTime(time)} / {formatTime(duration)}
          </span>
          <span className="flex-1" />
          <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} className={cx(ctrlBtn, "hidden md:inline-flex")}>
            {muted ? <MuteIcon size={18} /> : <VolumeIcon size={18} />}
          </button>
          <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Full screen"} className={cx(ctrlBtn, "hidden md:inline-flex")}>
            {fullscreen ? <ExitFullscreenIcon size={18} /> : <FullscreenIcon size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
