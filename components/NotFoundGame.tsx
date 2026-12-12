"use client";

// The 404 page's game: a skater in a Feectory hoodie rides through a sunset city
// of ad billboards. Jump (Space, ↑, a click or a tap) over "Skip ad" signs, cones
// and ad boxes, land on ledges and rails to grind them, collect likes and rack
// up views. One full-screen canvas draws the scene; the page's text and links
// sit on top of it.

import Link from "next/link";
import { Logo } from "@/components/dashboard/icons";
import { useCallback, useEffect, useRef, useState } from "react";

const C = {
  skyTop: "#FFF7E8",
  skyMid: "#F6E8FF",
  skyLow: "#DCD4FB",
  sun: "#FFC96B",
  sunGlow: "rgba(255, 201, 107, 0.28)",
  hills: "#CBC2F6",
  far: "#ABA0F0",
  near: "#3F3196",
  nearDark: "#352884",
  window: "#FFD98A",
  billboard: "#2B2270",
  walkTop: "#4D3FBF",
  walk: "#3A2E9E",
  walkLine: "#33288C",
  curb: "#261D6E",
  accent: "#5B5BD6",
  accentDark: "#4646B8",
  ink: "#17171C",
  white: "#FFFFFF",
  board: "#F25C7A",
  boardDark: "#C9405D",
  like: "#F25C7A",
  cone: "#FF8A3D",
  skin: "#C98B63",
  skinShade: "#B07552",
  pants: "#2B2270",
  beanie: "#FFC96B",
  beanieDark: "#E9A93E",
  ledge: "#9A8EE6",
  ledgeTop: "#D9D3FA",
  ledgeDark: "#7A6CD0",
  metal: "#ECEAF8",
  spark: "#FFD98A",
};

// World units; the canvas is scaled so the scene reads bigger on large screens.
const GRAVITY = 2400;
const JUMP = 880;
const BEST_KEY = "feectory.404.best";
const FIXED = 1 / 120;
const GRIND_VIEWS_PER_SECOND = 90;

type Phase = "ready" | "running" | "over";
type Kind = "sign" | "cone" | "box" | "ledge" | "rail";

interface Obstacle {
  kind: Kind;
  x: number;
  w: number;
  h: number;
}

interface Like {
  x: number;
  y: number;
  taken: boolean;
  pop: number;
}

interface Building {
  x: number;
  w: number;
  h: number;
  billboard: boolean;
  seed: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
}

interface World {
  phase: Phase;
  /** Size in world units (the canvas size divided by `scale`). */
  W: number;
  H: number;
  scale: number;
  /** Height of the skater's feet above the sidewalk, and vertical speed (up is positive). */
  h: number;
  vh: number;
  grind: Obstacle | null;
  tilt: number;
  speed: number;
  distance: number;
  scenery: number;
  bonus: number;
  nextObstacle: number;
  nextLike: number;
  obstacles: Obstacle[];
  likes: Like[];
  sparks: Spark[];
  popups: Popup[];
  far: Building[];
  near: Building[];
  t: number;
}

const GROUND_SIZES: Record<"sign" | "cone" | "box", { w: number; h: number }> = {
  sign: { w: 74, h: 62 },
  cone: { w: 34, h: 46 },
  box: { w: 44, h: 64 },
};

const isPlatform = (o: Obstacle) => o.kind === "ledge" || o.kind === "rail";

function groundTop(H: number): number {
  return H - Math.max(84, Math.round(H * 0.17));
}

function skaterX(W: number): number {
  return Math.max(64, Math.round(W * 0.17));
}

/** Bigger scenes on bigger screens, but never so zoomed that there's no room to react. */
function sceneScale(width: number, height: number): number {
  return Math.max(1, Math.min(1.8, height / 520, width / 430));
}

function makeSkyline(W: number, minH: number, maxH: number, billboards: boolean): Building[] {
  const list: Building[] = [];
  let x = -40;
  while (x < W + 300) {
    const w = 60 + Math.random() * 90;
    list.push({ x, w, h: minH + Math.random() * (maxH - minH), billboard: billboards && Math.random() < 0.35, seed: Math.random() });
    x += w + (billboards ? 10 + Math.random() * 30 : 4);
  }
  return list;
}

function newWorld(W: number, H: number, scale: number): World {
  const g = groundTop(H);
  return {
    phase: "ready",
    W,
    H,
    scale,
    h: 0,
    vh: 0,
    grind: null,
    tilt: 0,
    speed: 330,
    distance: 0,
    scenery: 0,
    bonus: 0,
    nextObstacle: 1.3,
    nextLike: 2,
    obstacles: [],
    likes: [],
    sparks: [],
    popups: [],
    far: makeSkyline(W, g * 0.18, g * 0.42, false),
    near: makeSkyline(W, g * 0.16, g * 0.34, true),
    t: 0,
  };
}

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 100_000) return `${Math.floor(n / 1000)}K`;
  return String(Math.floor(n)).padStart(5, "0");
}

function readBest(): number {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number): void {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(n)));
  } catch {
    // Private mode: the best score just isn't kept.
  }
}

export default function NotFoundGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const fontRef = useRef("system-ui, sans-serif");
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    setBest(readBest());
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    fontRef.current = getComputedStyle(document.body).fontFamily || fontRef.current;
  }, []);

  const jump = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    if (w.phase !== "running") {
      const fresh = newWorld(w.W, w.H, w.scale);
      fresh.phase = "running";
      worldRef.current = fresh;
      setPhase("running");
      setScore(0);
      return;
    }
    // From the sidewalk or off a grind.
    if (w.h <= 0.5 || w.grind) {
      w.grind = null;
      w.vh = JUMP;
    }
  }, []);

  // Space, ↑ or W: jump (and start). Doesn't steal keys from links or buttons.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "ArrowUp" && e.code !== "KeyW") return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(target.tagName))) return;
      e.preventDefault();
      jump();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return undefined;

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const scale = sceneScale(width, height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      const W = width / scale;
      const H = height / scale;
      const prev = worldRef.current;
      if (!prev || prev.phase !== "running" || Math.abs(prev.H - H) > 30) {
        const fresh = newWorld(W, H, scale);
        if (prev) fresh.phase = prev.phase === "running" ? "ready" : prev.phase;
        worldRef.current = fresh;
      } else {
        prev.W = W;
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const end = (w: World) => {
      w.phase = "over";
      w.grind = null;
      setPhase("over");
      const views = w.distance / 6 + w.bonus;
      setScore(views);
      setBest((b) => {
        if (views <= b) return b;
        saveBest(views);
        return views;
      });
    };

    const spawn = (w: World) => {
      const platformChance = w.speed > 360 ? 0.38 : 0.2;
      if (Math.random() < platformChance) {
        const kind: Kind = Math.random() < 0.5 ? "ledge" : "rail";
        const width = 220 + Math.random() * 180;
        w.obstacles.push({ kind, x: w.W + 30, w: width, h: kind === "ledge" ? 40 : 54 });
        w.nextObstacle = width / w.speed + 0.7 + Math.random() * 0.6;
        // A like above the far end rewards a jump off the grind.
        if (Math.random() < 0.7) w.likes.push({ x: w.W + 30 + width - 30, y: groundTop(w.H) - (kind === "ledge" ? 150 : 165), taken: false, pop: 0 });
        return;
      }
      const kinds = ["sign", "cone", "box"] as const;
      const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
      w.obstacles.push({ kind, x: w.W + 30, ...GROUND_SIZES[kind] });
      w.nextObstacle = (0.8 + Math.random() * 1) * (440 / w.speed) + 0.45;
    };

    const update = (w: World, dt: number) => {
      w.t += dt;
      const running = w.phase === "running";
      const scroll = running ? w.speed : 70;
      w.scenery += scroll * dt;

      // Skyline layers scroll at their own depth and wrap around.
      for (const [layer, depth] of [
        [w.far, 0.12],
        [w.near, 0.32],
      ] as const) {
        for (const b of layer) b.x -= scroll * depth * dt;
        const first = layer[0];
        if (first && first.x + first.w < -20) {
          layer.shift();
          const last = layer[layer.length - 1]!;
          first.x = last.x + last.w + (depth > 0.2 ? 10 + Math.random() * 30 : 4);
          layer.push(first);
        }
      }

      for (const s of w.sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 900 * dt;
        s.life -= dt;
      }
      w.sparks = w.sparks.filter((s) => s.life > 0);
      for (const p of w.popups) {
        p.life -= dt;
        p.y -= 40 * dt;
      }
      w.popups = w.popups.filter((p) => p.life > 0);
      if (!running) return;

      w.speed = Math.min(780, w.speed + 12 * dt);
      w.distance += w.speed * dt;
      for (const o of w.obstacles) o.x -= w.speed * dt;
      for (const l of w.likes) l.x -= w.speed * dt;

      const g = groundTop(w.H);
      const px = skaterX(w.W);
      const prevH = w.h;

      if (w.grind) {
        // Ride the top until the board runs off the end.
        const p = w.grind;
        w.h = p.h;
        w.vh = 0;
        w.bonus += GRIND_VIEWS_PER_SECOND * dt;
        if (px - 6 > p.x + p.w) w.grind = null;
        if (Math.random() < dt * 60) {
          w.sparks.push({ x: px - 22, y: g - p.h, vx: -120 - Math.random() * 160, vy: -120 - Math.random() * 120, life: 0.25 + Math.random() * 0.2 });
        }
      } else {
        w.vh -= GRAVITY * dt;
        w.h = Math.max(0, w.h + w.vh * dt);
        if (w.h === 0) w.vh = Math.max(0, w.vh);
      }

      // Land on a ledge or rail coming down onto its top: grind it.
      if (!w.grind && w.vh <= 0) {
        for (const p of w.obstacles) {
          if (!isPlatform(p) || px < p.x + 6 || px > p.x + p.w - 6) continue;
          if (prevH >= p.h - 3 && w.h <= p.h) {
            w.grind = p;
            w.h = p.h;
            w.vh = 0;
            w.popups.push({ x: px + 46, y: g - p.h - 72, text: p.kind === "rail" ? "50-50 GRIND!" : "LEDGE GRIND!", life: 0.9 });
            break;
          }
        }
      }

      // The board tips back on take-off and levels out in the air.
      const targetTilt = w.grind ? 0 : w.h > 0 ? (w.vh > 300 ? -0.3 : w.vh > -200 ? -0.08 : 0.06) : 0;
      w.tilt += (targetTilt - w.tilt) * Math.min(1, dt * 14);

      // Crashes: the skater's body against anything solid.
      const body = { l: px - 16, r: px + 18, b: g - w.h, t: g - w.h - 104 };
      for (const o of w.obstacles) {
        if (o === w.grind) continue;
        if (isPlatform(o)) {
          const overlaps = body.r > o.x + 4 && body.l < o.x + o.w - 4;
          if (overlaps && w.h < o.h - 8) end(w);
        } else {
          const ob = { l: o.x + 6, r: o.x + o.w - 6, t: g - o.h + 6 };
          if (body.r > ob.l && body.l < ob.r && body.b > ob.t) end(w);
        }
        if (w.phase !== "running") return;
      }

      w.nextObstacle -= dt;
      if (w.nextObstacle <= 0) spawn(w);
      w.obstacles = w.obstacles.filter((o) => o.x + o.w > -40);

      w.nextLike -= dt;
      if (w.nextLike <= 0) {
        w.likes.push({ x: w.W + 30, y: g - (Math.random() < 0.5 ? 160 : 100), taken: false, pop: 0 });
        w.nextLike = 1.1 + Math.random() * 1.5;
      }
      const chest = g - w.h - 60;
      for (const l of w.likes) {
        if (l.taken) l.pop += dt;
        else if (Math.abs(l.x - px) < 36 && Math.abs(l.y - chest) < 62) {
          l.taken = true;
          w.bonus += 100;
        }
      }
      w.likes = w.likes.filter((l) => l.x > -40 && l.pop < 0.6);
    };

    let frame = 0;
    let last = performance.now();
    let pending = 0;
    let shown = -1;
    const step = (now: number) => {
      // Fixed physics steps: a slow frame never lets the skater pass through anything.
      pending = Math.min(0.25, pending + (now - last) / 1000);
      last = now;
      const w = worldRef.current!;
      while (pending >= FIXED) {
        update(w, FIXED);
        pending -= FIXED;
      }
      draw(ctx, w, fontRef.current);
      const views = Math.floor(w.distance / 6 + w.bonus);
      if (w.phase === "running" && views !== shown) {
        shown = views;
        setScore(views);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const action = touch ? "Tap" : "Press Space";
  return (
    <div
      className="relative min-h-[100svh] w-full select-none overflow-hidden"
      onPointerDown={(e) => {
        // Tap anywhere to jump, except on the page's links.
        if ((e.target as HTMLElement).closest("a, button")) return;
        jump();
      }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-manipulation" />

      <div className="pointer-events-none relative z-10 flex min-h-[100svh] flex-col">
        <header className="flex items-start justify-between gap-4 px-5 pt-5 md:px-10 md:pt-7">
          <Link href="/" className="pointer-events-auto inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-[0.04em] text-fc-accent no-underline hover:underline md:text-base">
            <span aria-hidden="true">◀</span> Back home
          </Link>
          <div className="text-right tabular-nums">
            <div className="text-[40px] font-black leading-none tracking-[-0.03em] text-fc-accent/90 md:text-[64px]">{formatViews(score)}</div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-[0.1em] text-fc-ink/60 md:text-xs">
              views · best <span className="text-fc-ink">{formatViews(best)}</span>
            </div>
          </div>
        </header>

        <div className="mx-auto mt-2 max-w-[760px] px-6 text-center md:mt-0">
          <Link href="/" className="pointer-events-auto mb-3 inline-flex items-center gap-1.5 text-fc-ink no-underline">
            <Logo height={18} />
            <span className="text-[15px] font-bold tracking-[-0.02em]">Feectory</span>
          </Link>
          <p className="m-0 text-xs font-bold uppercase tracking-[0.14em] text-fc-accent">Error 404</p>
          <h1 className="m-0 mt-2 text-[36px] font-black leading-[40px] tracking-[-0.03em] text-fc-ink md:text-[60px] md:leading-[64px]">
            Oops, wrong turn.
            <br />
            <span className="font-accent text-[44px] font-normal italic tracking-[-0.01em] text-fc-accent md:text-[72px]">Quick scroll?</span>
          </h1>
          <p className="m-0 mx-auto mt-3 max-w-[480px] text-[15px] leading-[22px] text-fc-ink/70">
            This page doesn&rsquo;t exist. {touch ? "Tap" : "Press Space"} to skate: jump the ads, grind the ledges and rails, grab the likes and go viral.
          </p>
        </div>

        <div className="mt-auto flex flex-col items-center gap-3 px-5 pb-5 md:flex-row md:items-end md:justify-between md:px-10 md:pb-6">
          <span className="order-2 text-xs font-medium text-white/80 md:order-1">
            {phase === "over" ? (
              <>
                <strong className="text-white">Bailed! The ad got you.</strong> {action} to go again.
              </>
            ) : phase === "running" ? (
              `${action} to jump · land on ledges and rails to grind`
            ) : (
              <>
                <kbd className="rounded-md border border-white/40 px-1.5 py-0.5 font-sans text-[11px] text-white">{touch ? "Tap" : "Space"}</kbd> to start
              </>
            )}
          </span>
          <div className="pointer-events-auto order-1 flex gap-2 md:order-2">
            <Link href="/dashboard" className="inline-flex h-10 items-center rounded-[10px] bg-white px-4 text-sm font-semibold text-fc-accent-ink no-underline shadow-[0_6px_16px_rgba(23,23,40,0.18)] hover:bg-fc-accent-tint">
              Open the workspace
            </Link>
            <Link href="/" className="inline-flex h-10 items-center rounded-[10px] border border-white/40 px-4 text-sm font-semibold text-white no-underline hover:bg-white/10">
              Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Drawing ---------- */

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function line(ctx: CanvasRenderingContext2D, color: string, width: number, ...pts: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, w: World, font: string) {
  const { W, H } = w;
  const g = groundTop(H);
  ctx.clearRect(0, 0, W, H);

  // Sky and sun.
  const sky = ctx.createLinearGradient(0, 0, 0, g);
  sky.addColorStop(0, C.skyTop);
  sky.addColorStop(0.55, C.skyMid);
  sky.addColorStop(1, C.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, g);
  const sunR = Math.min(W, H) * 0.2;
  const sunX = W * 0.66;
  const sunY = g - g * 0.36;
  ctx.fillStyle = C.sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Rolling hills.
  ctx.fillStyle = C.hills;
  ctx.beginPath();
  ctx.moveTo(0, g);
  const shift = (w.scenery * 0.05) % 2000;
  for (let x = 0; x <= W + 16; x += 16) {
    ctx.lineTo(x, g - g * 0.3 - Math.sin((x + shift) / 180) * 26 - Math.sin((x + shift) / 67) * 8);
  }
  ctx.lineTo(W, g);
  ctx.closePath();
  ctx.fill();

  // Far skyline: soft silhouettes.
  ctx.fillStyle = C.far;
  for (const b of w.far) {
    rr(ctx, b.x, g - b.h, b.w, b.h + 2, [6, 6, 0, 0]);
    ctx.fill();
  }

  // Near skyline: buildings with lit windows and ad billboards.
  for (const b of w.near) {
    const top = g - b.h;
    ctx.fillStyle = b.seed > 0.5 ? C.near : C.nearDark;
    rr(ctx, b.x, top, b.w, b.h + 2, [8, 8, 0, 0]);
    ctx.fill();
    ctx.fillStyle = C.window;
    const cols = Math.max(1, Math.floor((b.w - 16) / 16));
    const rows = Math.max(1, Math.floor((b.h - 30) / 22));
    ctx.globalAlpha = 0.85;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.sin(b.seed * 1000 + r * 7.1 + c * 3.3) > 0.45) ctx.fillRect(b.x + 10 + c * 16, top + 16 + r * 22, 7, 10);
      }
    }
    ctx.globalAlpha = 1;
    if (b.billboard && b.w > 70) {
      // A rooftop billboard showing a play button: every building runs ads here.
      const bw = Math.min(84, b.w - 10);
      const bx = b.x + (b.w - bw) / 2;
      const by = top - 44;
      ctx.fillStyle = C.billboard;
      ctx.fillRect(bx + bw / 2 - 2, by + 30, 4, 16);
      rr(ctx, bx, by, bw, 32, 6);
      ctx.fill();
      ctx.fillStyle = C.white;
      rr(ctx, bx + 4, by + 4, bw - 8, 24, 4);
      ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath();
      ctx.moveTo(bx + bw / 2 - 5, by + 9);
      ctx.lineTo(bx + bw / 2 - 5, by + 23);
      ctx.lineTo(bx + bw / 2 + 7, by + 16);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Sidewalk with moving slabs and a few cracks.
  ctx.fillStyle = C.walkTop;
  ctx.fillRect(0, g, W, 10);
  ctx.fillStyle = C.walk;
  ctx.fillRect(0, g + 10, W, H - g - 10);
  ctx.fillStyle = C.curb;
  ctx.fillRect(0, H - 22, W, 22);
  const slab = 120;
  const off = w.scenery % slab;
  for (let x = -off; x < W + slab; x += slab) {
    line(ctx, C.walkLine, 3, [x, g + 10], [x - 18, H - 22]);
    if (Math.floor((x + w.scenery) / slab) % 3 === 0) line(ctx, C.walkLine, 2, [x + 40, g + 22], [x + 52, g + 34], [x + 47, g + 44]);
  }

  for (const o of w.obstacles) drawObstacle(ctx, o, g, font);

  // Likes.
  for (const l of w.likes) {
    const scale = l.taken ? 1 + l.pop * 2 : 1 + Math.sin(w.t * 6 + l.x * 0.05) * 0.07;
    ctx.globalAlpha = l.taken ? Math.max(0, 1 - l.pop * 1.8) : 1;
    heart(ctx, l.x, l.y, 13 * scale);
    if (l.taken) {
      ctx.fillStyle = C.like;
      ctx.font = `800 15px ${font}`;
      ctx.textAlign = "center";
      ctx.fillText("+100", l.x, l.y - 22 - l.pop * 40);
    }
  }
  ctx.globalAlpha = 1;

  drawSkater(ctx, w, g);

  // Grind sparks and trick call-outs.
  for (const s of w.sparks) {
    ctx.globalAlpha = Math.min(1, s.life * 4);
    line(ctx, Math.random() < 0.5 ? C.spark : C.cone, 2, [s.x, s.y], [s.x - s.vx * 0.02, s.y - s.vy * 0.02]);
  }
  ctx.globalAlpha = 1;
  for (const p of w.popups) {
    ctx.globalAlpha = Math.min(1, p.life * 2.5);
    ctx.font = `900 18px ${font}`;
    ctx.textAlign = "left";
    ctx.lineWidth = 4;
    ctx.strokeStyle = C.white;
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = C.accent;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = C.like;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.9);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy - r * 0.35, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle, g: number, font: string) {
  const top = g - o.h;
  ctx.fillStyle = "rgba(20,14,60,0.25)";
  ctx.beginPath();
  ctx.ellipse(o.x + o.w / 2, g + 4, o.w / 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  switch (o.kind) {
    case "sign": {
      // A sidewalk sandwich board advertising its own skip button.
      line(ctx, C.ink, 4, [o.x + 12, g], [o.x + 22, top + 30]);
      line(ctx, C.ink, 4, [o.x + o.w - 12, g], [o.x + o.w - 22, top + 30]);
      rr(ctx, o.x, top, o.w, 40, 7);
      ctx.fillStyle = C.ink;
      ctx.fill();
      rr(ctx, o.x + 4, top + 4, o.w - 8, 32, 5);
      ctx.fillStyle = C.white;
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = `900 13px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("SKIP AD ›", o.x + o.w / 2, top + 21);
      ctx.textBaseline = "alphabetic";
      break;
    }
    case "cone": {
      ctx.fillStyle = C.cone;
      ctx.beginPath();
      ctx.moveTo(o.x + o.w / 2 - 5, top);
      ctx.lineTo(o.x + o.w / 2 + 5, top);
      ctx.lineTo(o.x + o.w - 4, g - 6);
      ctx.lineTo(o.x + 4, g - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.white;
      ctx.fillRect(o.x + 11, top + 16, o.w - 22, 6);
      ctx.fillRect(o.x + 8, top + 30, o.w - 16, 6);
      rr(ctx, o.x, g - 8, o.w, 8, 2);
      ctx.fillStyle = "#E0671F";
      ctx.fill();
      break;
    }
    case "box": {
      // A street news box, but it only sells ads.
      rr(ctx, o.x, top, o.w, o.h, 6);
      ctx.fillStyle = C.accent;
      ctx.fill();
      rr(ctx, o.x + 6, top + 8, o.w - 12, 24, 4);
      ctx.fillStyle = C.white;
      ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.font = `900 13px ${font}`;
      ctx.textAlign = "center";
      ctx.fillText("AD", o.x + o.w / 2, top + 25);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(o.x + 6, top + 40, o.w - 12, 4);
      ctx.fillRect(o.x + 8, g - 6, 6, 6);
      ctx.fillRect(o.x + o.w - 14, g - 6, 6, 6);
      break;
    }
    case "ledge": {
      // A concrete planter ledge with a metal edge, made for grinding.
      ctx.fillStyle = C.ledge;
      ctx.fillRect(o.x, top + 6, o.w, o.h - 6);
      ctx.fillStyle = C.ledgeDark;
      ctx.fillRect(o.x, g - 8, o.w, 8);
      for (let x = o.x + 60; x < o.x + o.w - 20; x += 60) ctx.fillRect(x, top + 10, 2, o.h - 18);
      rr(ctx, o.x - 3, top, o.w + 6, 7, 3);
      ctx.fillStyle = C.ledgeTop;
      ctx.fill();
      ctx.strokeStyle = C.ledgeDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case "rail": {
      // A handrail on posts.
      for (let x = o.x + 14; x <= o.x + o.w - 10; x += Math.max(70, (o.w - 28) / 3)) line(ctx, C.ink, 5, [x, g], [x, top + 3]);
      line(ctx, C.ink, 9, [o.x, top + 2], [o.x + o.w, top + 2]);
      line(ctx, C.metal, 5, [o.x + 1, top + 1], [o.x + o.w - 1, top + 1]);
      line(ctx, C.ink, 4, [o.x + 2, top + 2], [o.x - 6, g]);
      break;
    }
  }
}

function drawSkater(ctx: CanvasRenderingContext2D, w: World, g: number) {
  const px = skaterX(w.W);
  const crashed = w.phase === "over";
  const airborne = w.h > 0 && !w.grind;
  const rolling = w.phase === "running" && !airborne;
  const bob = rolling ? Math.sin(w.t * 20) * 1.2 : 0;
  const feetY = g - w.h; // the board's wheels touch here

  // Shadow on the sidewalk, smaller the higher the skater flies.
  const lift = Math.min(1, w.h / 220);
  ctx.fillStyle = "rgba(20,14,60,0.3)";
  ctx.beginPath();
  ctx.ellipse(px, w.grind ? feetY + 3 : g + 5, 32 * (1 - lift * 0.5), 5 * (1 - lift * 0.5), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, feetY - 13);
  if (crashed) {
    ctx.translate(-6, 4);
    ctx.rotate(0.85);
  } else ctx.rotate(w.tilt);

  // Board: deck with kicktails, trucks and spinning wheels.
  const spin = w.distance / 7;
  for (const wx of [-20, 20]) {
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(wx, 7, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    line(ctx, C.ink, 2, [wx + Math.cos(spin) * 4, 7 + Math.sin(spin) * 4], [wx - Math.cos(spin) * 4, 7 - Math.sin(spin) * 4]);
  }
  ctx.fillStyle = C.ink;
  ctx.fillRect(-24, 1, 8, 4);
  ctx.fillRect(16, 1, 8, 4);
  ctx.fillStyle = C.boardDark;
  rr(ctx, -34, -3, 68, 5, 3);
  ctx.fill();
  ctx.fillStyle = C.board;
  ctx.beginPath();
  ctx.moveTo(-38, -10);
  ctx.quadraticCurveTo(-31, -4, -24, -5);
  ctx.lineTo(24, -5);
  ctx.quadraticCurveTo(31, -4, 38, -10);
  ctx.lineTo(39, -6);
  ctx.quadraticCurveTo(32, 1, 24, 0);
  ctx.lineTo(-24, 0);
  ctx.quadraticCurveTo(-32, 1, -39, -6);
  ctx.closePath();
  ctx.fill();

  // Pose: crouched for take-off, landing and grinding; tucked in the air.
  const crouch = w.grind ? 8 : airborne ? (w.vh > 0 ? 4 : 10) : 2 + bob;
  const hipY = -44 + crouch;
  const tuck = airborne ? 6 : 0;

  // Legs: back leg, then front leg, knees bent forward; sneakers on the deck.
  const backFoot: [number, number] = [-14, -6];
  const frontFoot: [number, number] = [14, -6];
  line(ctx, C.pants, 8, [-4, hipY], [-6 + tuck, hipY + 18 - tuck / 2], backFoot);
  line(ctx, C.pants, 8, [4, hipY], [14 + tuck, hipY + 16 - tuck / 2], frontFoot);
  for (const [fx, fy] of [backFoot, frontFoot]) {
    rr(ctx, fx - 9, fy - 4, 18, 8, 3);
    ctx.fillStyle = C.white;
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = C.accent;
    ctx.fillRect(fx - 8, fy + 1, 16, 2);
  }

  // Torso: a Feectory hoodie, leaning into the ride.
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(0.16);
  rr(ctx, -15, -34, 30, 38, 10);
  ctx.fillStyle = C.accent;
  ctx.fill();
  ctx.fillStyle = C.accentDark;
  rr(ctx, -12, -6, 24, 9, 4); // front pocket
  ctx.fill();
  ctx.fillStyle = C.white;
  ctx.beginPath(); // the play logo on the chest
  ctx.moveTo(-1, -24);
  ctx.lineTo(-1, -14);
  ctx.lineTo(7, -19);
  ctx.closePath();
  ctx.fill();

  // Arms out for balance: wide on a grind, up in the air, swinging when rolling.
  const swing = rolling ? Math.sin(w.t * 6) * 6 : 0;
  const armUp = airborne ? -14 : w.grind ? -4 : 6;
  const reach = w.grind ? 30 : 24;
  for (const side of [-1, 1]) {
    const hand: [number, number] = [side * reach + (side > 0 ? 6 : 0), -26 + armUp + side * swing];
    line(ctx, C.accent, 7, [side * 10, -28], [side * 18, -22 + armUp / 2], hand);
    ctx.fillStyle = C.skin;
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head: neck, face, beanie with a pom-pom.
  ctx.fillStyle = C.skinShade;
  ctx.fillRect(-3, -40, 7, 7);
  const hy = -52;
  ctx.fillStyle = C.skin;
  ctx.beginPath();
  ctx.arc(2, hy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.skinShade;
  ctx.beginPath();
  ctx.arc(-6, hy + 1, 3, 0, Math.PI * 2); // ear
  ctx.fill();
  if (crashed) {
    line(ctx, C.ink, 2, [6, hy - 4], [11, hy + 1]);
    line(ctx, C.ink, 2, [11, hy - 4], [6, hy + 1]);
  } else {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(9, hy - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(9, hy + 4, 3.5, 0.15 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = C.beanie;
  ctx.beginPath();
  ctx.arc(2, hy - 3, 12.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  rr(ctx, -11, hy - 6, 26, 6, 3);
  ctx.fillStyle = C.beanieDark;
  ctx.fill();
  ctx.fillStyle = C.beanie;
  ctx.beginPath();
  ctx.arc(-2, hy - 16, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Speed lines while rolling fast.
  if (w.phase === "running" && w.speed > 480) {
    for (let i = 0; i < 3; i++) {
      const y = feetY - 40 - i * 16;
      const len = 14 + ((w.t * 60 + i * 13) % 18);
      ctx.globalAlpha = 0.55;
      line(ctx, C.white, 2, [px - 40 - len, y], [px - 40, y]);
    }
    ctx.globalAlpha = 1;
  }
}
