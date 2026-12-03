"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";

interface ContainerProps {
  children: ReactNode;
  className?: string;
}

interface SectionHeaderProps {
  title: ReactNode;
  children?: ReactNode;
}

interface Competitor {
  name: string;
  logo: string;
  angle: string;
  signal: string;
  color: string;
}

interface Opportunity {
  type: string;
  title: string;
  signal: string;
  recommendation: string;
  metric: string;
  icon: string;
}

export const Container = ({ children, className = "" }: ContainerProps) => (
  <div className={`growth-container ${className}`}>{children}</div>
);
export const SectionHeader = ({ title, children }: SectionHeaderProps) => (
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

const competitors: Competitor[] = [
  {
    name: "Yazio",
    logo: "/apps/yazio-logo.png",
    angle: "Build the habit",
    signal: "Positioning & reviews",
    color: "yazio",
  },
  {
    name: "Cal AI",
    logo: "/apps/calai-logo.png",
    angle: "Make logging effortless",
    signal: "Ads & creative patterns",
    color: "calai",
  },
  {
    name: "BitePal",
    logo: "/apps/bitepal-logo.png",
    angle: "Make nutrition feel personal",
    signal: "Messaging & metadata",
    color: "bitepal",
  },
];
const opportunities: Opportunity[] = [
  {
    type: "Creative opportunity",
    title: "Sell the meal. Skip the maths.",
    signal:
      "In this example, calorie-tracker creatives lead with speed. Nutri could stand out by showing an ordinary meal, without weighing every ingredient.",
    recommendation:
      "Test a real-life meal angle: a familiar lunch, one photo, and less logging friction.",
    metric: "Cal AI + Yazio · Creative research",
    icon: "✳",
  },
  {
    type: "Competitor momentum",
    title: "Cal AI makes a move.",
    signal:
      "Example signal: Cal AI moves from #71 to #34 in Health & Fitness, with 11 new ads in the same week.",
    recommendation:
      "Review the recurring meal-demo hooks, then test one using your own app’s experience.",
    metric: "Cal AI · Example ranking movement",
    icon: "↗",
  },
  {
    type: "ASO opportunity",
    title: "Make calorie tracking obvious.",
    signal:
      "Compare Nutri’s vague subtitle with the calorie-tracking positioning of Yazio, Cal AI, and BitePal. Is the main use case clear enough?",
    recommendation:
      "Test “Calorie & macro tracker” against “A little healthier, every day.” Keep the rest of your listing consistent.",
    metric: "3 competitors · Metadata comparison",
    icon: "Aa",
  },
];

export function CompetitorLogo({
  app,
  size = 32,
}: {
  app: Pick<Competitor, "name" | "logo">;
  size?: number;
}) {
  return (
    <Image
      src={app.logo}
      alt={app.name}
      width={size}
      height={size}
      className="competitor-logo"
    />
  );
}

const CYCLE_MS = 3600;

export function AgentPreview() {
  const [active, setActive] = useState(0);
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAnimate(true);
    const id = setInterval(
      () => setActive((i) => (i + 1) % opportunities.length),
      CYCLE_MS,
    );
    return () => clearInterval(id);
  }, []);

  return (
    <div className="agent-preview">
      <div className="preview-toolbar">
        <span className="preview-crumbs">
          <AgentMark />
          <strong>Feectory</strong>
          <span className="toolbar-divider">/</span>
          <span>Weekly briefing</span>
        </span>
        <span className="preview-label">Example</span>
      </div>
      <div className="preview-main">
        <div className="preview-intro">
          <div className="demo-app-row">
            <span className="app-icon">n.</span>
            <span>
              <strong>Nutri</strong>
              <small>Your calorie tracker</small>
            </span>
          </div>
          <h3>3 things worth your attention.</h3>
          <div className="demo-competitors">
            <span>Researching</span>
            {competitors.map((app) => (
              <CompetitorLogo key={app.name} app={app} size={22} />
            ))}
          </div>
        </div>
        <div className="preview-opportunities">
          {opportunities.map((o, i) => (
            <div
              key={o.type}
              className={`mini-opportunity ${i === active ? "is-active" : ""}`}
            >
              {animate && i === active && (
                <span
                  className="cycle-progress"
                  style={{ animationDuration: `${CYCLE_MS}ms` }}
                  aria-hidden="true"
                />
              )}
              <span className="signal-icon">{o.icon}</span>
              <small>{o.type}</small>
              <strong>{o.title}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CompetitorWorld() {
  return (
    <section className="competitor-world">
      <Container>
        <p className="competitor-world-heading">
          Building a calorie tracker? Meet the apps in your orbit.
        </p>
        <div className="competitor-orbit">
          {competitors.map((app) => (
            <div className="competitor-brand" key={app.name}>
              <CompetitorLogo app={app} size={40} />
              <span>
                <strong>{app.name}</strong>
                <small>{app.angle}</small>
              </span>
            </div>
          ))}
        </div>
        <p className="market-disclaimer">
          Example market · Not customers or partners
        </p>
      </Container>
    </section>
  );
}

export function ProblemSection() {
  return (
    <section className="problem-section">
      <Container>
        <h2 className="growth-title">
          You have the data.
          <br />
          <em>You need a next move.</em>
        </h2>
        <div className="research-tags">
          {[
            "App Store",
            "Competitor research",
            "Ad libraries",
            "Spreadsheets",
            "Analytics",
            "AI tools",
          ].map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <p className="growth-body">
          Six tabs later, you’re still the researcher. Feectory connects the
          signals and brings you a short list of experiments worth your time.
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
              Connect your app.
              <br />
              <em>Feectory does the research.</em>
            </>
          }
        />
        <ol className="card-grid steps-grid">
          {[
            [
              "Connect",
              "Paste your App Store URL. Your app, category, positioning, and competitors become the starting point.",
            ],
            [
              "Research",
              "Feectory watches rankings, reviews, metadata, and competitor advertising for relevant changes.",
            ],
            [
              "Find opportunities",
              "Get the few signals that matter, with evidence and a recommended next move.",
            ],
            [
              "Create experiments",
              "Turn a recommendation into a hypothesis, creative brief, or metadata test you can run.",
            ],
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

export function Opportunities() {
  const [selected, setSelected] = useState(0);
  const o = opportunities[selected];
  return (
    <section id="opportunities" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              Your competitors leave clues.
              <br />
              <em>Your agent connects them.</em>
            </>
          }
        >
          Every opportunity connects what changed, why it matters, and what you
          could do about it.
        </SectionHeader>
        <div
          className="opportunity-tabs"
          role="tablist"
          aria-label="Example opportunities"
        >
          {opportunities.map((item, i) => (
            <button
              key={item.type}
              id={`opportunity-tab-${i}`}
              role="tab"
              aria-selected={selected === i}
              aria-controls="opportunity-panel"
              onClick={() => setSelected(i)}
              tabIndex={selected === i ? 0 : -1}
              onKeyDown={(e) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                ) {
                  e.preventDefault();
                  const next =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? 2
                        : (selected + (e.key === "ArrowRight" ? 1 : 2)) % 3;
                  setSelected(next);
                  document.getElementById(`opportunity-tab-${next}`)?.focus();
                }
              }}
            >
              {item.type}
            </button>
          ))}
        </div>
        <div
          className="growth-card opportunity-detail"
          id="opportunity-panel"
          role="tabpanel"
          aria-labelledby={`opportunity-tab-${selected}`}
        >
          <div className="opportunity-copy panel-fade" key={`copy-${selected}`}>
            <small className="card-label">{o.metric}</small>
            <h3>{o.title}</h3>
            <p>{o.signal}</p>
            <div className="recommendation">
              <small className="card-label">Recommended experiment</small>
              <p>{o.recommendation}</p>
            </div>
            <a className="text-link" href="#experiment">
              See an example experiment →
            </a>
          </div>
          <div className="research-evidence">
            <div className="panel-fade" key={`evidence-${selected}`}>
              {selected === 0 ? (
                <div className="creative-tiles">
                  <div className="creative-tile">
                    <small>Concept A</small>
                    <strong>
                      Your lunch.
                      <br />
                      Not a maths test.
                    </strong>
                    <span className="creative-emoji" aria-hidden="true">
                      🥗
                    </span>
                  </div>
                  <div className="creative-tile">
                    <small>Concept B</small>
                    <strong>
                      Eat. Snap.
                      <br />
                      Get on with life.
                    </strong>
                    <span className="creative-emoji" aria-hidden="true">
                      🥙
                    </span>
                    <span className="creative-chip">Lunch logged ✓</span>
                  </div>
                </div>
              ) : selected === 1 ? (
                <div className="ranking-evidence">
                  <small className="card-label">
                    Cal AI · Health &amp; Fitness
                  </small>
                  <strong>
                    #71 <b>→</b> #34
                  </strong>
                  <p>Movement over the last 7 days</p>
                  <div className="evidence-row">
                    <strong>11</strong>
                    <span>new ads in the same period</span>
                  </div>
                </div>
              ) : (
                <div className="metadata-evidence">
                  <small className="card-label">Nutri · current subtitle</small>
                  <p>A little healthier, every day</p>
                  <small className="card-label">Competitor positioning</small>
                  {["Yazio", "Cal AI", "BitePal"].map((n) => (
                    <div key={n}>
                      <span>{n}</span>
                      <mark>calorie tracking</mark>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        <p className="example-note">
          Illustrative research, not live market data.
        </p>
      </Container>
    </section>
  );
}

export function Experiment() {
  return (
    <section id="experiment" className="growth-section">
      <Container>
        <SectionHeader
          title={
            <>
              A signal. A hook. <em>A test.</em>
            </>
          }
        >
          Feectory drafts the hypothesis and creative brief. You choose what to
          run.
        </SectionHeader>
        <div className="growth-card experiment-card">
          <div className="experiment-card-header">
            <span>Experiment 001</span>
            <span className="draft-badge">Draft</span>
          </div>
          <h3>Test the real-life meal angle</h3>
          <blockquote>“Your lunch shouldn’t be a maths test.”</blockquote>
          <div className="experiment-details">
            <div>
              <small className="card-label">Hypothesis</small>
              <p>
                A real meal with less logging friction beats a generic
                calorie-counting promise.
              </p>
            </div>
            <div>
              <small className="card-label">15-second creative</small>
              <p>
                Show lunch → Snap a photo in Nutri → “Less logging. More
                living.”
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Intelligence() {
  return (
    <section id="intelligence" className="growth-section intelligence-section">
      <Container>
        <SectionHeader
          title={
            <>
              Four sources. <em>One clear brief.</em>
            </>
          }
        />
        <div className="card-grid">
          {[
            ["◎", "App Store", "Rankings, metadata & reviews"],
            ["↗", "Ads", "Competitor launches & messaging"],
            ["✳", "Creatives", "Hooks, formats & recurring angles"],
            ["◈", "Market", "Apps & strategies gaining momentum"],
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
