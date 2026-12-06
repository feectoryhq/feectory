"use client";

import { useEffect, useState, type ReactNode } from "react";

// Landing page sections. The examples use the demo catalog's fictional apps.

interface Segment {
  label: string;
  start: number;
  end: number;
  short: string;
}

interface Example {
  tab: string;
  app: string;
  initial: string;
  color: string;
  category: string;
  meta: string;
  hook: string;
  summary: string;
  points: string[];
  segments: Segment[];
}

export const Container = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`growth-container ${className}`}>{children}</div>
);

export const SectionHeader = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <div className="section-header">
    <h2 className="growth-title">{title}</h2>
    {children && <p className="growth-body">{children}</p>}
  </div>
);

export const AgentMark = () => (
  <span className="agent-mark" aria-hidden="true">
    ✳
  </span>
);

const examples: Example[] = [
  {
    tab: "UGC confession",
    app: "Lumen",
    initial: "L",
    color: "#3F4E63",
    category: "Sleep tracker",
    meta: "Lumen · TikTok ad · UGC · 0:24",
    hook: "I stopped scrolling at 2am after one change",
    summary:
      "Opens on a moment the viewer recognises instantly, then promises a single fix instead of a whole system. The app only appears once the problem has landed.",
    points: [
      "Specific, relatable time in the first second (“2am”).",
      "“One change” lowers the effort the viewer expects.",
      "The app waits until 0:08, so it reads as a solution, not an ad.",
    ],
    segments: [
      { label: "Hook", start: 0, end: 3, short: "Face to camera in bed, phone glow" },
      { label: "Problem", start: 3, end: 8, short: "Late-night scrolling, morning alarm" },
      { label: "Demo", start: 8, end: 19, short: "Wind-down timer screen recording" },
      { label: "CTA", start: 19, end: 24, short: "“Try it tonight” end card" },
    ],
  },
  {
    tab: "POV skit",
    app: "Pocketly",
    initial: "P",
    color: "#4F5D4A",
    category: "Budgeting app",
    meta: "Pocketly · Instagram Reel · Skit · 0:18",
    hook: "POV: you open your bank app without fear",
    summary:
      "A POV caption puts the viewer inside a feeling they already know, then flips it. The skit carries the message, so the app can stay in the background until the payoff.",
    points: [
      "“POV” makes the viewer the main character from the first frame.",
      "It names an emotion (fear), not a feature.",
      "The balance screen is the punchline, not the pitch.",
    ],
    segments: [
      { label: "Hook", start: 0, end: 2, short: "POV caption, hand over the app" },
      { label: "Setup", start: 2, end: 7, short: "Flashback to money anxiety" },
      { label: "Payoff", start: 7, end: 14, short: "Calm open, budget summary" },
      { label: "CTA", start: 14, end: 18, short: "Free trial end card" },
    ],
  },
  {
    tab: "Creator story",
    app: "Fitloop",
    initial: "F",
    color: "#6B4E46",
    category: "Workout app",
    meta: "Fitloop · TikTok ad · Creator · 0:31",
    hook: "My trainer quit, so I tried this instead",
    summary:
      "A small personal setback becomes the reason to try the app. The creator stays the hero, and the app is framed as the replacement coach rather than a product.",
    points: [
      "Conflict in the first line (“my trainer quit”) gives a reason to keep watching.",
      "Real workout footage carries most of the video.",
      "In-app coaching is shown, not described.",
    ],
    segments: [
      { label: "Hook", start: 0, end: 3, short: "Creator in the gym, on-screen line" },
      { label: "Problem", start: 3, end: 9, short: "No plan between machines" },
      { label: "Demo", start: 9, end: 25, short: "Workout with in-app coaching" },
      { label: "CTA", start: 25, end: 31, short: "Progress screen end card" },
    ],
  },
];

const time = (s: number) => `0:${String(Math.round(s)).padStart(2, "0")}`;

const CYCLE_MS = 3000;

/** Hero preview: one library item, stepping through its structure. */
export function LibraryPreview() {
  const item = examples[0]!;
  const [active, setActive] = useState(0);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAnimate(true);
    const id = setInterval(() => setActive((i) => (i + 1) % item.segments.length), CYCLE_MS);
    return () => clearInterval(id);
  }, [item.segments.length]);

  return (
    <div className="agent-preview">
      <div className="preview-toolbar">
        <span className="preview-crumbs">
          <AgentMark />
          <strong>Feectory</strong>
          <span className="toolbar-divider">/</span>
          <span>Library</span>
          <span className="toolbar-divider">/</span>
          <span>{item.app}</span>
        </span>
        <span className="preview-label">Example</span>
      </div>
      <div className="preview-main">
        <div className="preview-intro">
          <div className="demo-app-row">
            <span className="app-icon" style={{ background: item.color, color: "white", fontSize: 18, letterSpacing: 0 }}>
              {item.initial}
            </span>
            <span>
              <strong>{item.app}</strong>
              <small>{item.category}</small>
            </span>
          </div>
          <h3>
            I stopped scrolling at 2am after <em>one change</em>
          </h3>
          <div className="demo-competitors">
            <span>TikTok ad · UGC · 0:24</span>
          </div>
        </div>
        <div className="preview-opportunities preview-structure">
          {item.segments.map((s, i) => (
            <div key={s.label} className={`mini-opportunity ${i === active ? "is-active" : ""}`}>
              {animate && i === active && (
                <span className="cycle-progress" style={{ animationDuration: `${CYCLE_MS}ms` }} aria-hidden="true" />
              )}
              <span className="signal-icon">{i + 1}</span>
              <small>
                {s.label} · {time(s.start)}–{time(s.end)}
              </small>
              <strong>{s.short}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const platforms = [
  { name: "TikTok", what: "Ads and organic posts", mark: "♪" },
  { name: "Instagram", what: "Reels and carousels", mark: "◎" },
  { name: "Meta", what: "Feed and Reels ads", mark: "∞" },
  { name: "YouTube", what: "Shorts and ads", mark: "▶" },
];

export function PlatformStrip() {
  return (
    <section className="competitor-world">
      <Container>
        <p className="competitor-world-heading">High-performing content from the platforms where apps grow.</p>
        <div className="competitor-orbit">
          {platforms.map((p) => (
            <div className="competitor-brand" key={p.name}>
              <span className="platform-mark" aria-hidden="true">
                {p.mark}
              </span>
              <span>
                <strong>{p.name}</strong>
                <small>{p.what}</small>
              </span>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function ProblemSection() {
  return (
    <section className="problem-section">
      <Container>
        <h2 className="growth-title">
          You saw the post that worked.
          <br />
          <em>Now make yours.</em>
        </h2>
        <div className="research-tags">
          {["Saved TikToks", "Screenshots", "Ad libraries", "Bookmarks", "Notes app", "Group chats"].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <p className="growth-body">
          The best ideas end up scattered across six places, with no note on why they worked. Feectory keeps them in one
          library, each one broken down, so you can reuse the idea instead of copying the ad.
        </p>
      </Container>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              Study what works.
              <br />
              <em>Make it yours.</em>
            </>
          }
        />
        <ol className="card-grid steps-grid">
          {[
            ["Browse", "High-performing ads and organic posts from top consumer apps. Filter by platform, format, app and category."],
            ["Understand", "Every example is broken down: the hook word for word, the structure second by second, and why it lands."],
            ["Save", "Keep the ones you like in collections, share them with a link, and follow the apps you compete with."],
            ["Make", "Plan your post in a project with your references next to the brief, then draft it with your own AI."],
          ].map(([title, body], i) => (
            <li key={title} className="growth-card">
              <span className="step-number">{i + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

export function Breakdowns() {
  const [selected, setSelected] = useState(0);
  const o = examples[selected]!;
  const total = o.segments.at(-1)!.end;
  return (
    <section id="library" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              Every example,
              <br />
              <em>broken down.</em>
            </>
          }
        >
          See what the post does, why it works, and how it&rsquo;s built, second by second.
        </SectionHeader>
        <div className="opportunity-tabs" role="tablist" aria-label="Example breakdowns">
          {examples.map((item, i) => (
            <button
              key={item.tab}
              id={`example-tab-${i}`}
              role="tab"
              aria-selected={selected === i}
              aria-controls="example-panel"
              onClick={() => setSelected(i)}
              tabIndex={selected === i ? 0 : -1}
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                  e.preventDefault();
                  const n = examples.length;
                  const next =
                    e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (selected + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
                  setSelected(next);
                  document.getElementById(`example-tab-${next}`)?.focus();
                }
              }}
            >
              {item.tab}
            </button>
          ))}
        </div>
        <div className="growth-card opportunity-detail" id="example-panel" role="tabpanel" aria-labelledby={`example-tab-${selected}`}>
          <div className="opportunity-copy panel-fade" key={`copy-${selected}`}>
            <small className="card-label">{o.meta}</small>
            <h3>“{o.hook}”</h3>
            <p>{o.summary}</p>
            <div className="recommendation">
              <small className="card-label">Why it works</small>
              <ul className="why-points">
                {o.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="research-evidence">
            <div className="panel-fade structure-evidence" key={`structure-${selected}`}>
              <small className="card-label">Structure · {time(total)}</small>
              <div className="structure-bar" aria-hidden="true">
                {o.segments.map((s) => (
                  <span key={s.label} style={{ flexGrow: s.end - s.start }}>
                    {s.label}
                  </span>
                ))}
              </div>
              {o.segments.map((s) => (
                <div key={s.label} className="structure-row">
                  <mark>{s.label}</mark>
                  <span>{s.short}</span>
                  <small>
                    {time(s.start)}–{time(s.end)}
                  </small>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="example-note">Illustrative examples.</p>
      </Container>
    </section>
  );
}

const agents = [
  {
    name: "Claude",
    logo: "/brands/claude.svg",
    hook: "Seven nights asleep before midnight. One setting.",
    script: "Face to camera in bed → a week of bedtimes on screen → turn on Wind-down → “Try it tonight.”",
  },
  {
    name: "Codex",
    logo: "/brands/openai.svg",
    hook: "I fixed my sleep with one setting. Here’s week one.",
    script: "Alarm at 7am, wide awake → rewind to 11pm → Wind-down dims the phone → “One setting. That’s it.”",
  },
] as const;

const TYPE_MS = 38;
const HOLD_MS = 2600;

/** Types each agent's draft in turn: Claude, then Codex, then again. */
function useDrafting() {
  const [state, setState] = useState({ agent: 0, chars: agents[0].hook.length, live: false });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let agent = 0;
    let chars = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const full = agents[agent]!.hook.length;
      if (chars < full) {
        chars += 1;
        setState({ agent, chars, live: true });
        timer = setTimeout(tick, TYPE_MS);
      } else {
        timer = setTimeout(() => {
          agent = (agent + 1) % agents.length;
          chars = 0;
          setState({ agent, chars, live: true });
          timer = setTimeout(tick, 350);
        }, HOLD_MS);
      }
    };
    setState({ agent: 0, chars: 0, live: true });
    timer = setTimeout(tick, 600);
    return () => clearTimeout(timer);
  }, []);

  return state;
}

export function AgentsSection() {
  const { agent, chars, live } = useDrafting();
  const current = agents[agent]!;
  const typing = live && chars < current.hook.length;
  const longest = agents.reduce((a, b) => (b.hook.length > a.length ? b.hook : a), "");

  return (
    <section id="agents" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              Your references. <em>Your AI. Your post.</em>
            </>
          }
        >
          Connect the AI you already pay for, like Claude or Codex. It reads your saved examples and drafts the brief,
          script and captions. You choose what to post.
        </SectionHeader>
        <div className="agents-stage">
          {agents.map((a, i) => (
            <div key={a.name} className={`agent-float agent-float-${i} ${i === agent ? "is-active" : ""}`} aria-hidden="true">
              <span className="agent-tile">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.logo} alt="" width={30} height={30} />
              </span>
              <span className="agent-name">{a.name}</span>
            </div>
          ))}
          <span className="agent-spark agent-spark-0" aria-hidden="true">✳</span>
          <span className="agent-spark agent-spark-1" aria-hidden="true">✦</span>
          <span className="agent-spark agent-spark-2" aria-hidden="true">✳</span>

          <div className="growth-card experiment-card">
            <div className="experiment-card-header">
              <span>Project · Wind-down feature launch</span>
              <span className="draft-badge">Coming soon</span>
            </div>
            <div className="agent-status" key={current.name}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.logo} alt="" width={16} height={16} />
              <span>
                <strong>{current.name}</strong> {typing ? "is drafting" : "drafted this"}
              </span>
              {typing && <span className="agent-dots" aria-hidden="true"><i /><i /><i /></span>}
            </div>
            <h3>Drafted from a saved example</h3>
            <blockquote className="agent-draft">
              <span className="agent-draft-ghost" aria-hidden="true">“{longest}”</span>
              <span className="agent-draft-text" aria-hidden="true">
                “{current.hook.slice(0, chars)}
                {chars >= current.hook.length && "”"}
                {live && <span className={`agent-caret ${typing ? "" : "is-idle"}`} />}
              </span>
              <span className="sr-only">“{current.hook}”</span>
            </blockquote>
            <div className="experiment-details">
              <div>
                <small className="card-label">References</small>
                <p>Lumen, “I stopped scrolling at 2am”: the late-night confession hook and the delayed app reveal.</p>
              </div>
              <div className="panel-fade" key={`script-${current.name}`}>
                <small className="card-label">20-second script</small>
                <p>{current.script}</p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className="growth-section intelligence-section">
      <Container>
        <SectionHeader
          title={
            <>
              One library. <em>Every way in.</em>
            </>
          }
        />
        <div className="card-grid">
          {[
            ["▦", "Library", "Top-performing ads and posts in one feed"],
            ["◎", "Apps", "Follow apps and see everything they publish"],
            ["✳", "Hooks", "3–5 second openers to put on your own demo"],
            ["◫", "Slideshows", "Carousels, studied slide by slide"],
          ].map(([icon, title, body]) => (
            <div key={title} className="growth-card source-card">
              <span className="source-icon">{icon}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
