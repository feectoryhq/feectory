"use client";

// The 404 page's game: Feecto, Feectory's little app-icon mascot, skates through
// a sunset city of ad billboards. Jump (Space, ↑, a click or a tap) over "Skip ad"
// signs, cones and ad boxes, collect likes, and rack up views. The whole scene is
// drawn on one full-screen canvas; the page's text and links sit on top of it.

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
  ink: "#17171C",
  white: "#FFFFFF",
  board: "#F25C7A",
  boardDark: "#C9405D",
  like: "#F25C7A",
  cone: "#FF8A3D",
};

const GRAVITY = 2400;
const JUMP = -860;
const BEST_KEY = "feectory.404.best";
const FIXED = 1 / 120;

type Phase = "ready" | "running" | "over";
type Kind = "sign" | "cone" | "box";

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

interface World {
  phase: Phase;
  W: number;
  H: number;
  y: number;
  vy: number;
  tilt: number;
  speed: number;
  distance: number;
  scenery: number;
  bonus: number;
  nextObstacle: number;
  nextLike: number;
  obstacles: Obstacle[];
  likes: Like[];
  far: Building[];
  near: Building[];
  t: number;
}

const SIZES: Record<Kind, { w: number; h: number }> = {
  sign: { w: 74, h: 62 },
  cone: { w: 34, h: 46 },
  box: { w: 44, h: 64 },
};

function groundTop(H: number): number {
  return H - Math.max(96, Math.round(H * 0.17));
}

function playerX(W: number): number {
  return Math.max(48, Math.round(W * 0.14));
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

function newWorld(W: number, H: number): World {
  const g = groundTop(H);
  return {
    phase: "ready",
    W,
    H,
    y: 0,
    vy: 0,
    tilt: 0,
    speed: 360,
    distance: 0,
    scenery: 0,
    bonus: 0,
    nextObstacle: 1.2,
    nextLike: 1.9,
    obstacles: [],
    likes: [],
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
      const fresh = newWorld(w.W, w.H);
      fresh.phase = "running";
      worldRef.current = fresh;
      setPhase("running");
      setScore(0);
      return;
    }
    if (w.y >= -2) w.vy = JUMP;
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
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const prev = worldRef.current;
      if (!prev || prev.phase !== "running" || Math.abs(prev.H - H) > 40) {
        const fresh = newWorld(W, H);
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
      setPhase("over");
      const views = w.distance / 6 + w.bonus;
      setScore(views);
      setBest((b) => {
        if (views <= b) return b;
        saveBest(views);
        return views;
      });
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
      if (!running) return;

      w.speed = Math.min(820, w.speed + 13 * dt);
      w.distance += w.speed * dt;
      w.vy += GRAVITY * dt;
      w.y = Math.min(0, w.y + w.vy * dt);
      if (w.y === 0) w.vy = 0;
      // The board tips back on take-off and levels out in the air.
      const targetTilt = w.y < 0 ? (w.vy < -300 ? -0.32 : w.vy < 200 ? -0.08 : 0.06) : 0;
      w.tilt += (targetTilt - w.tilt) * Math.min(1, dt * 14);

      const g = groundTop(w.H);
      w.nextObstacle -= dt;
      if (w.nextObstacle <= 0) {
        const kinds: Kind[] = ["sign", "cone", "box"];
        const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
        w.obstacles.push({ kind, x: w.W + 30, ...SIZES[kind] });
        w.nextObstacle = (0.8 + Math.random() * 1) * (440 / w.speed) + 0.4;
      }
      w.nextLike -= dt;
      if (w.nextLike <= 0) {
        w.likes.push({ x: w.W + 30, y: g - (Math.random() < 0.5 ? 150 : 90), taken: false, pop: 0 });
        w.nextLike = 1 + Math.random() * 1.5;
      }

      const px = playerX(w.W);
      const top = g - 86 + w.y;
      const box = { l: px + 8, r: px + 56, t: top + 8, b: g - 4 + w.y };
      for (const o of w.obstacles) {
        o.x -= w.speed * dt;
        const ob = { l: o.x + 6, r: o.x + o.w - 6, t: g - o.h + 6, b: g };
        if (w.phase === "running" && box.r > ob.l && box.l < ob.r && box.b > ob.t && box.t < ob.b) end(w);
      }
      w.obstacles = w.obstacles.filter((o) => o.x + o.w > -40);
      for (const l of w.likes) {
        l.x -= w.speed * dt;
        if (l.taken) l.pop += dt;
        else if (Math.abs(l.x - (px + 32)) < 34 && Math.abs(l.y - (top + 40)) < 44) {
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
      // Fixed physics steps: a slow frame never lets Feecto pass through an obstacle.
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
          <div className="text-right tabular-nums" aria-live="off">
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
          <p className="m-0 mx-auto mt-3 max-w-[460px] text-[15px] leading-[22px] text-fc-ink/70">
            This page doesn&rsquo;t exist. {touch ? "Tap" : "Press Space"} to skate, jump the ads, grab the likes and go viral.
          </p>
        </div>

        <div className="mt-auto flex flex-col items-center gap-3 px-5 pb-5 md:flex-row md:items-end md:justify-between md:px-10 md:pb-6">
          <span className="order-2 text-xs font-medium text-white/80 md:order-1">
            {phase === "over" ? (
              <>
                <strong className="text-white">Skipped! The ad got you.</strong> {action} to go again.
              </>
            ) : phase === "running" ? (
              `${action} to jump`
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
  const shift = (w.scenery * 0.05) % W;
  for (let x = 0; x <= W; x += 16) {
    const y = g - g * 0.3 - Math.sin((x + shift) / 180) * 26 - Math.sin((x + shift) / 67) * 8;
    ctx.lineTo(x, y);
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
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.sin(b.seed * 1000 + r * 7.1 + c * 3.3) > 0.45;
        if (!lit) continue;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(b.x + 10 + c * 16, top + 16 + r * 22, 7, 10);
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
  ctx.strokeStyle = C.walkLine;
  ctx.lineWidth = 3;
  const slab = 120;
  const off = w.scenery % slab;
  for (let x = -off; x < W + slab; x += slab) {
    ctx.beginPath();
    ctx.moveTo(x, g + 10);
    ctx.lineTo(x - 18, H - 22);
    ctx.stroke();
    if (Math.floor((x + w.scenery) / slab) % 3 === 0) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 40, g + 22);
      ctx.lineTo(x + 52, g + 34);
      ctx.lineTo(x + 47, g + 44);
      ctx.stroke();
      ctx.lineWidth = 3;
    }
  }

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

  for (const o of w.obstacles) drawObstacle(ctx, o, g, font);
  drawSkater(ctx, w, g);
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

  if (o.kind === "sign") {
    // A sidewalk sandwich board advertising its own skip button.
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(o.x + 12, g);
    ctx.lineTo(o.x + 22, top + 30);
    ctx.moveTo(o.x + o.w - 12, g);
    ctx.lineTo(o.x + o.w - 22, top + 30);
    ctx.stroke();
    ctx.lineCap = "butt";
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
  } else if (o.kind === "cone") {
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
  } else {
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
  }
}

function drawSkater(ctx: CanvasRenderingContext2D, w: World, g: number) {
  const px = playerX(w.W);
  const rolling = w.phase === "running" && w.y === 0;
  const bob = rolling ? Math.sin(w.t * 22) * 1.2 : 0;
  const baseY = g + w.y; // bottom of the wheels
  const crashed = w.phase === "over";

  // Shadow, smaller the higher Feecto flies.
  const lift = Math.min(1, -w.y / 200);
  ctx.fillStyle = "rgba(20,14,60,0.3)";
  ctx.beginPath();
  ctx.ellipse(px + 32, g + 5, 30 * (1 - lift * 0.5), 5 * (1 - lift * 0.5), 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px + 32, baseY - 10);
  ctx.rotate(crashed ? 0.5 : w.tilt);

  // Board: deck, kicktails and spinning wheels.
  const spin = w.distance / 7;
  for (const wx of [-19, 19]) {
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(wx, 5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(spin) * 4, 5 + Math.sin(spin) * 4);
    ctx.lineTo(wx - Math.cos(spin) * 4, 5 - Math.sin(spin) * 4);
    ctx.stroke();
  }
  ctx.fillStyle = C.ink;
  ctx.fillRect(-22, -2, 6, 5);
  ctx.fillRect(16, -2, 6, 5);
  ctx.fillStyle = C.boardDark;
  rr(ctx, -34, -6, 68, 7, 4);
  ctx.fill();
  ctx.fillStyle = C.board;
  ctx.beginPath();
  ctx.moveTo(-36, -12);
  ctx.quadraticCurveTo(-30, -6, -24, -7);
  ctx.lineTo(24, -7);
  ctx.quadraticCurveTo(30, -6, 36, -12);
  ctx.lineTo(37, -8);
  ctx.quadraticCurveTo(31, -1, 24, -2);
  ctx.lineTo(-24, -2);
  ctx.quadraticCurveTo(-31, -1, -37, -8);
  ctx.closePath();
  ctx.fill();

  // Legs and sneakers.
  const crouch = w.y < 0 && w.vy < 0 ? 4 : 0;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-10, -26 + crouch + bob);
  ctx.lineTo(-14, -12);
  ctx.moveTo(10, -26 + crouch + bob);
  ctx.lineTo(13, -12);
  ctx.stroke();
  ctx.fillStyle = C.white;
  for (const sx of [-15, 14]) {
    rr(ctx, sx - 8, -14, 16, 7, 3);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Body: the app icon, with a highlight.
  const bodyY = -70 + crouch + bob;
  rr(ctx, -24, bodyY, 48, 46, 13);
  ctx.fillStyle = C.accent;
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  rr(ctx, -19, bodyY + 4, 38, 14, 8);
  ctx.fill();

  // Arms out for balance, swinging a little.
  const swing = rolling ? Math.sin(w.t * 6) * 0.25 : w.y < 0 ? -0.6 : 0;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, bodyY + 26);
    ctx.lineTo(side * 36, bodyY + 18 + side * swing * 14);
    ctx.stroke();
  }
  ctx.lineCap = "butt";

  // Face: a play-button eye and a round eye, looking ahead.
  ctx.fillStyle = C.white;
  ctx.beginPath();
  ctx.moveTo(4, bodyY + 15);
  ctx.lineTo(4, bodyY + 31);
  ctx.lineTo(17, bodyY + 23);
  ctx.closePath();
  ctx.fill();
  if (crashed) {
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, bodyY + 18);
    ctx.lineTo(-6, bodyY + 26);
    ctx.moveTo(-6, bodyY + 18);
    ctx.lineTo(-14, bodyY + 26);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-10, bodyY + 23, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(-8.5, bodyY + 23, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Speed lines while rolling fast.
  if (w.phase === "running" && w.speed > 480) {
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const y = baseY - 30 - i * 14;
      const len = 14 + ((w.t * 60 + i * 13) % 18);
      ctx.beginPath();
      ctx.moveTo(px - 8 - len, y);
      ctx.lineTo(px - 8, y);
      ctx.stroke();
    }
  }
}
