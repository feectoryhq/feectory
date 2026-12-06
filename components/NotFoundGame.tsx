"use client";

// A small runner game for the 404 page. "Feecto", a little app icon, hops over
// "Skip ad" buttons and loading spinners and collects likes; the score is views.
// Space, ↑ or a tap jumps. Everything is drawn on a canvas in Feectory's colours.

import { useCallback, useEffect, useRef, useState } from "react";

const COLORS = {
  accent: "#5B5BD6",
  accentDark: "#4040B0",
  tint: "#EEEEFC",
  line: "#D6D6F7",
  soft: "#F7F7FE",
  ink: "#17171C",
  muted: "#A8A8B2",
  like: "#F25C7A",
  white: "#FFFFFF",
};

const HEIGHT = 300;
const GROUND = 48; // ground band height
const GRAVITY = 2300;
const JUMP = -780;
const BEST_KEY = "feectory.404.best";

type Phase = "ready" | "running" | "over";

interface Obstacle {
  kind: "skip" | "spinner" | "stack";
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

interface Card {
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
}

interface World {
  phase: Phase;
  width: number;
  y: number;
  vy: number;
  speed: number;
  distance: number;
  bonus: number;
  nextObstacle: number;
  nextLike: number;
  obstacles: Obstacle[];
  likes: Like[];
  cards: Card[];
  t: number;
  squash: number;
}

function formatViews(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.floor(n / 1000)}K`;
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function newWorld(width: number): World {
  const cards: Card[] = [];
  for (let i = 0; i < 9; i++) {
    const depth = i % 3 === 0 ? 0.35 : 0.2;
    const h = 70 + Math.random() * 60;
    cards.push({ x: Math.random() * width, y: 30 + Math.random() * 90, w: h * 0.58, h, depth });
  }
  return {
    phase: "ready",
    width,
    y: 0,
    vy: 0,
    speed: 340,
    distance: 0,
    bonus: 0,
    nextObstacle: 1.1,
    nextLike: 1.8,
    obstacles: [],
    likes: [],
    cards,
    t: 0,
    squash: 0,
  };
}

const OBSTACLES: Record<Obstacle["kind"], { w: number; h: number }> = {
  skip: { w: 86, h: 30 },
  spinner: { w: 34, h: 34 },
  stack: { w: 36, h: 58 },
};

export default function NotFoundGame() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const fontRef = useRef("system-ui, sans-serif");
  const touchRef = useRef(false);
  const [touch, setTouch] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");

  useEffect(() => {
    setBest(readBest());
    fontRef.current = getComputedStyle(document.body).fontFamily || fontRef.current;
    touchRef.current = window.matchMedia("(pointer: coarse)").matches;
    setTouch(touchRef.current);
  }, []);

  const jump = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    if (w.phase !== "running") {
      const fresh = newWorld(w.width);
      fresh.phase = "running";
      worldRef.current = fresh;
      setPhase("running");
      setScore(0);
      return;
    }
    if (w.y >= 0) {
      w.vy = JUMP;
      w.squash = 1;
    }
  }, []);

  // Keyboard: Space, ↑ or W jumps (and starts), without scrolling the page.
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
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const resize = () => {
      const width = wrap.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(HEIGHT * dpr);
      canvas.style.height = `${HEIGHT}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!worldRef.current) worldRef.current = newWorld(width);
      worldRef.current.width = width;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    let frame = 0;
    let last = performance.now();
    let shownScore = -1;

    // Physics runs in small fixed steps, so a slow or dropped frame never lets
    // Feecto pass through an obstacle or slows the game down.
    const FIXED = 1 / 120;
    let pending = 0;
    const step = (now: number) => {
      pending = Math.min(0.25, pending + (now - last) / 1000);
      last = now;
      const w = worldRef.current!;
      while (pending >= FIXED) {
        update(w, FIXED);
        pending -= FIXED;
      }
      draw(ctx, w, fontRef.current, touchRef.current);
      const views = w.distance / 6 + w.bonus;
      if (Math.floor(views) !== shownScore && w.phase === "running") {
        shownScore = Math.floor(views);
        setScore(views);
      }
      frame = requestAnimationFrame(step);
    };

    const update = (w: World, dt: number) => {
      w.t += dt;
      w.squash = Math.max(0, w.squash - dt * 4);
      const scroll = w.phase === "running" ? w.speed : 60;
      for (const c of w.cards) {
        c.x -= scroll * c.depth * dt;
        if (c.x + c.w < 0) {
          c.x = w.width + Math.random() * 120;
          c.y = 30 + Math.random() * 90;
        }
      }
      if (w.phase !== "running") return;

      w.speed = Math.min(760, w.speed + 14 * dt);
      w.distance += w.speed * dt;

      // Jump physics: y is the height above the ground (0 or negative).
      w.vy += GRAVITY * dt;
      w.y = Math.min(0, w.y + w.vy * dt);
      if (w.y === 0) w.vy = 0;

      w.nextObstacle -= dt;
      if (w.nextObstacle <= 0) {
        const kinds: Obstacle["kind"][] = ["skip", "spinner", "stack"];
        const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
        w.obstacles.push({ kind, x: w.width + 20, ...OBSTACLES[kind] });
        const gap = 0.75 + Math.random() * 0.9;
        w.nextObstacle = gap * (420 / w.speed) + 0.35;
      }
      w.nextLike -= dt;
      if (w.nextLike <= 0) {
        const high = Math.random() < 0.5;
        w.likes.push({ x: w.width + 20, y: HEIGHT - GROUND - (high ? 130 : 70), taken: false, pop: 0 });
        w.nextLike = 1.1 + Math.random() * 1.4;
      }

      const px = 72;
      const size = 40;
      const top = HEIGHT - GROUND - size + w.y;
      const box = { l: px + 7, r: px + size - 7, t: top + 7, b: top + size - 2 };

      for (const o of w.obstacles) {
        o.x -= w.speed * dt;
        const ob = { l: o.x + 4, r: o.x + o.w - 4, t: HEIGHT - GROUND - o.h + 4, b: HEIGHT - GROUND };
        if (box.r > ob.l && box.l < ob.r && box.b > ob.t && box.t < ob.b) {
          w.phase = "over";
          setPhase("over");
          const views = w.distance / 6 + w.bonus;
          setScore(views);
          setBest((b) => {
            if (views > b) {
              saveBest(views);
              return views;
            }
            return b;
          });
        }
      }
      w.obstacles = w.obstacles.filter((o) => o.x + o.w > -20);

      for (const l of w.likes) {
        l.x -= w.speed * dt;
        if (l.taken) l.pop += dt;
        else if (Math.abs(l.x - (px + size / 2)) < 26 && Math.abs(l.y - (top + size / 2)) < 30) {
          l.taken = true;
          w.bonus += 100;
        }
      }
      w.likes = w.likes.filter((l) => l.x > -30 && l.pop < 0.5);
    };

    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-end justify-between px-1">
        <span className="text-xs font-medium text-fc-muted">{touch ? (phase === "running" ? "Tap to jump" : "Tap to play") : phase === "running" ? "Jump with Space, ↑ or a click" : "Press Space or click to play"}</span>
        <div className="text-right tabular-nums">
          <div className="text-[28px] font-bold leading-none tracking-[-0.02em] text-fc-accent md:text-[34px]">{formatViews(score)}</div>
          <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-fc-label">
            views · best <span className="text-fc-ink">{formatViews(best)}</span>
          </div>
        </div>
      </div>
      <div ref={wrapRef} className="relative w-full overflow-hidden rounded-2xl border border-fc-line bg-fc-soft">
        <canvas
          ref={canvasRef}
          className="block w-full cursor-pointer touch-manipulation"
          role="img"
          aria-label="A small game: jump over ads and collect likes. Press Space, click or tap to play."
          onPointerDown={(e) => {
            e.preventDefault();
            jump();
          }}
        />
      </div>
    </div>
  );
}

function draw(ctx: CanvasRenderingContext2D, w: World, font: string, touch: boolean) {
  const W = w.width;
  const groundTop = HEIGHT - GROUND;
  ctx.clearRect(0, 0, W, HEIGHT);

  // Sky: a soft wash of the accent tint.
  const sky = ctx.createLinearGradient(0, 0, 0, groundTop);
  sky.addColorStop(0, COLORS.white);
  sky.addColorStop(1, COLORS.tint);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, groundTop);

  // Far layer: floating post cards, like a feed drifting by.
  for (const c of w.cards) {
    ctx.globalAlpha = c.depth > 0.3 ? 0.9 : 0.55;
    roundRect(ctx, c.x, c.y, c.w, c.h, 8);
    ctx.fillStyle = COLORS.white;
    ctx.fill();
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLORS.tint;
    roundRect(ctx, c.x + 6, c.y + 6, c.w - 12, c.h * 0.55, 5);
    ctx.fill();
    ctx.fillStyle = COLORS.line;
    roundRect(ctx, c.x + 6, c.y + c.h * 0.55 + 12, (c.w - 12) * 0.8, 4, 2);
    ctx.fill();
    roundRect(ctx, c.x + 6, c.y + c.h * 0.55 + 20, (c.w - 12) * 0.5, 4, 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ground: a progress-bar timeline with moving ticks.
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(0, groundTop, W, GROUND);
  ctx.fillStyle = COLORS.accentDark;
  ctx.fillRect(0, groundTop, W, 4);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  const offset = w.distance % 48;
  for (let x = -offset; x < W; x += 48) ctx.fillRect(x, groundTop + 18, 22, 3);

  // Likes.
  for (const l of w.likes) {
    const scale = l.taken ? 1 + l.pop * 2 : 1 + Math.sin(w.t * 6 + l.x * 0.05) * 0.06;
    ctx.globalAlpha = l.taken ? Math.max(0, 1 - l.pop * 2) : 1;
    heart(ctx, l.x, l.y, 11 * scale, COLORS.like);
    if (l.taken) {
      ctx.fillStyle = COLORS.like;
      ctx.font = `700 13px ${font}`;
      ctx.textAlign = "center";
      ctx.fillText("+100", l.x, l.y - 18 - l.pop * 30);
    }
  }
  ctx.globalAlpha = 1;

  // Obstacles.
  for (const o of w.obstacles) {
    const y = groundTop - o.h;
    if (o.kind === "skip") {
      roundRect(ctx, o.x, y, o.w, o.h, 15);
      ctx.fillStyle = COLORS.ink;
      ctx.fill();
      ctx.fillStyle = COLORS.white;
      ctx.font = `600 12px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Skip ad ›", o.x + o.w / 2, y + o.h / 2 + 1);
      ctx.textBaseline = "alphabetic";
    } else if (o.kind === "spinner") {
      const cx = o.x + o.w / 2;
      const cy = y + o.h / 2;
      ctx.lineWidth = 5;
      ctx.strokeStyle = COLORS.line;
      ctx.beginPath();
      ctx.arc(cx, cy, o.w / 2 - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.ink;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, o.w / 2 - 3, w.t * 6, w.t * 6 + Math.PI * 1.2);
      ctx.stroke();
      ctx.lineCap = "butt";
    } else {
      for (let i = 0; i < 2; i++) {
        roundRect(ctx, o.x + (i ? 3 : 0), y + i * 30, o.w - (i ? 6 : 0), 28, 6);
        ctx.fillStyle = i ? COLORS.ink : "#3A3A44";
        ctx.fill();
      }
      ctx.fillStyle = COLORS.white;
      ctx.font = `700 11px ${font}`;
      ctx.textAlign = "center";
      ctx.fillText("AD", o.x + o.w / 2, y + 18);
    }
  }

  // Feecto: an app icon with a play button for a face.
  const size = 40;
  const px = 72;
  const airborne = w.y < 0;
  const stretch = airborne ? 1.08 : 1 - Math.sin(w.t * 18) * (w.phase === "running" ? 0.04 : 0.015);
  const squash = 1 - w.squash * 0.18;
  const h = size * stretch * (airborne ? 1 : squash);
  const width = size * (2 - stretch);
  const x = px + (size - width) / 2;
  const top = groundTop - h + w.y;

  ctx.fillStyle = "rgba(23,23,40,0.12)";
  ctx.beginPath();
  ctx.ellipse(px + size / 2, groundTop + 2, size * (0.45 + w.y / 600), 4, 0, 0, Math.PI * 2);
  ctx.fill();

  roundRect(ctx, x, top, width, h, 11);
  ctx.fillStyle = COLORS.accent;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  roundRect(ctx, x + 4, top + 4, width - 8, h * 0.35, 7);
  ctx.fill();

  // Play-button eye and a second dot eye, looking ahead.
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.moveTo(x + width * 0.52, top + h * 0.34);
  ctx.lineTo(x + width * 0.52, top + h * 0.62);
  ctx.lineTo(x + width * 0.76, top + h * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + width * 0.33, top + h * 0.46, 3.4, 0, Math.PI * 2);
  ctx.fill();
  if (w.phase === "over") {
    ctx.strokeStyle = COLORS.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.27, top + h * 0.4);
    ctx.lineTo(x + width * 0.39, top + h * 0.52);
    ctx.moveTo(x + width * 0.39, top + h * 0.4);
    ctx.lineTo(x + width * 0.27, top + h * 0.52);
    ctx.stroke();
  }

  // Ready and game-over messages.
  if (w.phase !== "running") {
    const title = w.phase === "over" ? "Skipped! The ad got you." : "Lost in the feed?";
    const action = touch ? "Tap" : "Press Space";
    const hint = w.phase === "over" ? `${action} to go again` : `${action} to start scrolling`;
    ctx.font = `700 20px ${font}`;
    const boxW = Math.min(W - 32, Math.max(ctx.measureText(title).width, 250) + 56);
    const boxX = W / 2 - boxW / 2;
    const boxY = groundTop / 2 - 46;
    ctx.shadowColor = "rgba(23,23,40,0.12)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, boxX, boxY, boxW, 84, 16);
    ctx.fillStyle = COLORS.white;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.textAlign = "center";
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(title, W / 2, boxY + 36);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `600 14px ${font}`;
    ctx.fillText(hint, W / 2, boxY + 62);
  }
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.9);
  ctx.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.7, cy - r * 1.3, cx, cy - r * 0.45);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r * 1.3, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.9);
  ctx.fill();
}
