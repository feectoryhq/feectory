"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AI_ASSISTANTS, CONTENT_SOURCES, MCP_SERVER_URL, WORKSPACE_TOOLS } from "@/libs/dashboard/settings-data";
import type { AiAssistant } from "@/libs/dashboard/settings-data";
import { Button, Switch, cx } from "../ui";
import { CheckIcon, CopyIcon } from "../icons";
import SettingsFrame from "./SettingsFrame";
import { CodeIcon, MonoTile, SectionHeader, SettingsCard, StatePill, comingSoon } from "./parts";

interface AssistantCardProps {
  assistant: AiAssistant;
  connected: boolean;
  onToggle: () => void;
}

function AssistantCard({ assistant, connected, onToggle }: AssistantCardProps) {
  return (
    <article
      aria-label={assistant.name}
      className={cx("flex flex-col gap-4 rounded-2xl border bg-white p-5", connected ? "border-fc-accent-line" : "border-fc-line")}
    >
      <div className="flex items-center gap-3">
        <MonoTile size={44} bg={assistant.tileBg} fg={assistant.tileFg}>
          {assistant.mono}
        </MonoTile>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-semibold">{assistant.name}</span>
          <span className="text-xs text-fc-muted">{assistant.by}</span>
        </span>
        <StatePill tone={connected ? "success" : "neutral"}>{connected ? "Connected" : "Not connected"}</StatePill>
      </div>
      <p className="m-0 text-sm leading-[21px] text-fc-ink-2">{assistant.desc}</p>
      {connected && (
        <dl className="m-0 flex flex-col gap-2.5 rounded-xl border border-fc-line bg-fc-panel p-3.5 text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-fc-muted">API key</dt>
            <dd className="m-0 truncate font-mono text-fc-ink">{assistant.key}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-fc-muted">Used for</dt>
            <dd className="m-0 text-right text-fc-ink">{assistant.usedFor}</dd>
          </div>
        </dl>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        <Button variant={connected ? "secondary" : "primary"} className={cx("h-[38px]", connected && "text-fc-ink-2")} onClick={onToggle}>
          {connected ? "Disconnect" : `Connect ${assistant.name}`}
        </Button>
        {connected && (
          <Button className="h-[38px]" aria-label={`Manage ${assistant.name}`} onClick={() => comingSoon(`Managing the ${assistant.name} connection is coming soon.`)}>
            Manage
          </Button>
        )}
      </div>
    </article>
  );
}

function McpServer() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(MCP_SERVER_URL);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the URL and copy it manually.");
    }
  }

  return (
    <SettingsCard className="flex flex-wrap items-center gap-4 bg-fc-panel p-5">
      <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fc-accent-tint text-fc-accent">
        <CodeIcon />
      </span>
      <span className="flex min-w-0 flex-[1_1_280px] flex-col gap-0.5">
        <span className="text-[15px] font-semibold">Use Feectory from your assistant</span>
        <span className="text-[13px] text-fc-muted">Add this MCP server in Claude or Codex to search your library and collections from chat.</span>
      </span>
      <div className="flex h-10 min-w-0 flex-[1_1_260px] items-center gap-2 rounded-[10px] border border-fc-field bg-white pl-3 pr-1.5 focus-within:border-fc-accent focus-within:shadow-fc-focus">
        <label htmlFor="mcp-url" className="sr-only">
          MCP server URL
        </label>
        <input
          id="mcp-url"
          type="text"
          readOnly
          value={MCP_SERVER_URL}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[13px] text-fc-ink outline-none focus:ring-0"
        />
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied MCP server URL" : "Copy MCP server URL"}
          className="inline-flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-fc-field bg-white px-2.5 text-xs font-medium text-fc-ink transition-colors hover:bg-fc-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fc-accent"
        >
          {copied ? <CheckIcon size={14} className="text-fc-accent" /> : <CopyIcon size={14} className="text-fc-muted" />}
          {copied ? "Copied" : "Copy"}
        </button>
        <span role="status" className="sr-only">
          {copied ? "MCP server URL copied to clipboard" : ""}
        </span>
      </div>
    </SettingsCard>
  );
}

function AiAssistants() {
  const [connected, setConnected] = useState<Record<string, boolean>>(() => Object.fromEntries(AI_ASSISTANTS.map((a) => [a.id, a.connected])));
  return (
    <section aria-labelledby="ai-heading" className="flex flex-col gap-3.5">
      <SectionHeader id="ai-heading" title="AI assistants" description="Use Claude or Codex to analyse hooks, draft briefs and write scripts from your references." />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-4">
        {AI_ASSISTANTS.map((a) => (
          <AssistantCard key={a.id} assistant={a} connected={connected[a.id]} onToggle={() => setConnected((c) => ({ ...c, [a.id]: !c[a.id] }))} />
        ))}
      </div>
      <McpServer />
    </section>
  );
}

function ContentSources() {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(CONTENT_SOURCES.map((s) => [s.id, s.on])));
  return (
    <section aria-labelledby="sources-heading" className="flex flex-col gap-3.5">
      <SectionHeader id="sources-heading" title="Content sources" description="Where Feectory collects ads and organic posts from." />
      <SettingsCard as="ul" className="m-0 list-none px-5 py-1">
        {CONTENT_SOURCES.map((s) => (
          <li key={s.id} className="flex items-center gap-3 border-b border-fc-line-soft py-3.5 last:border-b-0">
            <MonoTile>{s.mono}</MonoTile>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{s.name}</span>
              <span className="text-xs text-fc-muted">{s.desc}</span>
            </span>
            <Switch checked={on[s.id]} label={s.name} onChange={(v) => setOn((o) => ({ ...o, [s.id]: v }))} />
          </li>
        ))}
      </SettingsCard>
    </section>
  );
}

function WorkspaceTools() {
  return (
    <section aria-labelledby="tools-heading" className="flex flex-col gap-3.5">
      <SectionHeader id="tools-heading" title="Workspace tools" />
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3 p-0">
        {WORKSPACE_TOOLS.map((t) => (
          <li key={t.id} className="flex items-center gap-3 rounded-[14px] border border-fc-line bg-white p-4">
            <MonoTile>{t.mono}</MonoTile>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-medium">{t.name}</span>
              <span className="text-xs text-fc-muted">{t.desc}</span>
            </span>
            <Button size="sm" className="rounded-[9px]" aria-label={`Connect ${t.name}`} onClick={() => comingSoon(`The ${t.name} integration is coming soon.`)}>
              Connect
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ConnectionsView() {
  return (
    <SettingsFrame section="connections">
      <AiAssistants />
      <ContentSources />
      <WorkspaceTools />
    </SettingsFrame>
  );
}
