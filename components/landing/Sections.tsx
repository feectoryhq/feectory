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

const sources = [
  { name: "TikTok", kind: "Ads · Organic", logo: "/brands/tiktok.svg" },
  { name: "Instagram", kind: "Reels · Carousels", logo: "/brands/instagram.svg" },
  { name: "YouTube", kind: "Shorts", logo: "/brands/youtube.svg" },
  { name: "Meta Ads", kind: "Feed · Reels", logo: "/brands/meta.svg" },
];

export function SourcesSection() {
  return (
    <section id="sources" className="growth-section sources-section">
      <Container>
        <SectionHeader
          title={
            <>
              Every platform.
              <br />
              <em>Only what performs.</em>
            </>
          }
        >
          The top-performing ads and organic posts from the platforms where apps grow, so you start from what already works.
        </SectionHeader>
        <ul className="sources-grid">
          {sources.map((s, i) => (
            <li key={s.name} className="source-tile" style={{ animationDelay: `${-i * 1.3}s` }}>
              <span className="source-logo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.logo} alt="" width={36} height={36} />
              </span>
              <strong>{s.name}</strong>
              <small>{s.kind}</small>
            </li>
          ))}
        </ul>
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

const assistants = [
  { name: "Claude", logo: "/brands/claude.svg" },
  { name: "Codex", logo: "/brands/openai.svg" },
];

export function AssistantSection() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setActive((i) => (i + 1) % assistants.length), 2800);
    return () => clearInterval(id);
  }, []);

  return (
    <section id="agents" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              Bring your own <em>assistant</em>
            </>
          }
        >
          Connect the Claude or Codex subscription you already pay for. It reads your library and makes new content from
          it.
        </SectionHeader>
        <div
          className="byo-diagram"
          role="img"
          aria-label="Claude and Codex connect to Feectory, which turns your library into content ideas, slideshows and videos"
        >
          <div className="byo-assistants">
            {assistants.map((a, i) => (
              <span key={a.name} className={`byo-tile ${i === active ? "is-active" : ""}`} style={{ animationDelay: `${-i * 2.2}s` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={a.logo} alt="" width={34} height={34} />
                <small>{a.name}</small>
              </span>
            ))}
          </div>

          <span className="byo-line" aria-hidden="true">
            <i />
          </span>

          <span className="byo-hub" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" width={28} height={46} />
          </span>

          <span className="byo-line" aria-hidden="true">
            <i style={{ animationDelay: "1.1s" }} />
          </span>

          <div className="byo-outputs" aria-hidden="true">
            <div className="byo-output">
              <div className="byo-ideas">
                {[56, 68, 48, 60].map((w, i) => (
                  <span key={i}>
                    <b className={i === 3 ? "is-soft" : ""} />
                    <i style={{ width: w, animationDelay: `${i * 0.45}s` }} />
                  </span>
                ))}
              </div>
              <small>Content ideas</small>
            </div>
            <div className="byo-output">
              <div className="byo-slides">
                <span />
                <span />
                <span>5 things I stopped doing</span>
              </div>
              <small>Slideshows</small>
            </div>
            <div className="byo-output">
              <div className="byo-video">
                <span className="byo-play">
                  <PlayGlyph />
                </span>
                <span className="byo-progress">
                  <i />
                </span>
              </div>
              <small>Videos</small>
            </div>
          </div>
        </div>
        <p className="byo-cta">
          <a className="text-link" href="#top">
            Coming soon · Join the waitlist →
          </a>
        </p>
      </Container>
    </section>
  );
}

const PlayGlyph = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
  </svg>
);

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
