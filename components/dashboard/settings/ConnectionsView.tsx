"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CONTENT_SOURCES, WORKSPACE_TOOLS } from "@/libs/dashboard/settings-data";
import { assistantSetups, type UsageClass } from "@/libs/dashboard/mcp-setup";
import { Button, PillTabs, Switch } from "../ui";
import { CheckIcon, CopyIcon } from "../icons";
import ConnectedClients from "./ConnectedClients";
import SettingsFrame from "./SettingsFrame";
import { CodeIcon, MonoTile, SectionHeader, SettingsCard, comingSoon } from "./parts";

/** The server's MCP setup, from the page (server side). */
export type McpSetup = { url: string; limits: Record<UsageClass, number> } | { url: null; missing: string[] };

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(text: string, key = text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error("Could not copy. Select the text and copy it manually.");
    }
  }
  return { copied, copy };
}

const copyButton =
  "inline-flex h-[30px] shrink-0 items-center gap-1 rounded-lg border border-fc-field bg-white px-2.5 text-xs font-medium text-fc-ink transition-colors hover:bg-fc-panel focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-fc-accent";

function McpServer({ url }: { url: string }) {
  const { copied, copy } = useCopy();
  return (
    <SettingsCard className="flex flex-wrap items-center gap-4 bg-fc-panel p-5">
      <span aria-hidden="true" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fc-accent-tint text-fc-accent">
        <CodeIcon />
      </span>
      <span className="flex min-w-0 flex-[1_1_280px] flex-col gap-0.5">
        <span className="text-[15px] font-semibold">Use Feectory from your assistant</span>
        <span className="text-[13px] text-fc-muted">Add this MCP server to Claude, ChatGPT, Codex or Gemini to search the Library and save drafts to your projects from chat.</span>
      </span>
      <div className="flex h-10 min-w-0 flex-[1_1_260px] items-center gap-2 rounded-[10px] border border-fc-field bg-white pl-3 pr-1.5 focus-within:border-fc-accent focus-within:shadow-fc-focus">
        <label htmlFor="mcp-url" className="sr-only">
          MCP server URL
        </label>
        <input
          id="mcp-url"
          type="text"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[13px] text-fc-ink outline-hidden focus:ring-0"
        />
        <button type="button" onClick={() => copy(url)} aria-label={copied === url ? "Copied MCP server URL" : "Copy MCP server URL"} className={copyButton}>
          {copied === url ? <CheckIcon size={14} className="text-fc-accent" /> : <CopyIcon size={14} className="text-fc-muted" />}
          {copied === url ? "Copied" : "Copy"}
        </button>
        <span role="status" className="sr-only">
          {copied === url ? "MCP server URL copied to clipboard" : ""}
        </span>
      </div>
    </SettingsCard>
  );
}

function McpDisabled({ missing }: { missing: string[] }) {
  return (
    <SettingsCard className="flex flex-col gap-2 bg-fc-panel p-5">
      <span className="text-[15px] font-semibold">The MCP server is off on this deployment</span>
      <p className="m-0 text-[13px] leading-5 text-fc-muted">
        To let assistants connect, set these environment variables and redeploy (see docs/mcp.md):
      </p>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5 font-mono text-[13px] text-fc-ink-2">
        {missing.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </SettingsCard>
  );
}

function SetupSteps({ url }: { url: string }) {
  const setups = assistantSetups(url);
  const [current, setCurrent] = useState(setups[0].id);
  const { copied, copy } = useCopy();
  const setup = setups.find((s) => s.id === current) || setups[0];
  return (
    <div className="flex flex-col gap-3.5">
      <PillTabs label="Assistant" value={current} onChange={setCurrent} options={setups.map((s) => ({ value: s.id, label: s.name }))} />
      <SettingsCard className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <MonoTile size={44} bg={setup.tileBg} fg={setup.tileFg}>
            {setup.mono}
          </MonoTile>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] font-semibold">{setup.name}</span>
            <span className="text-xs text-fc-muted">{setup.by}</span>
          </span>
        </div>
        <ol className="m-0 flex list-decimal flex-col gap-3 pl-5 text-sm leading-[21px] text-fc-ink-2">
          {setup.steps.map((step, i) => (
            <li key={i} className="pl-1">
              {step.text}
              {step.code && (
                <div className="mt-2 flex items-start gap-2 rounded-[10px] border border-fc-line bg-fc-panel py-2 pl-3 pr-1.5">
                  <pre className="m-0 min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[13px] leading-5 text-fc-ink">{step.code}</pre>
                  <button type="button" onClick={() => copy(step.code!, `${setup.id}-${i}`)} aria-label="Copy" className={copyButton}>
                    {copied === `${setup.id}-${i}` ? <CheckIcon size={14} className="text-fc-accent" /> : <CopyIcon size={14} className="text-fc-muted" />}
                    {copied === `${setup.id}-${i}` ? "Copied" : "Copy"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
        {setup.note && <p className="m-0 text-xs leading-[18px] text-fc-muted">{setup.note}</p>}
      </SettingsCard>
    </div>
  );
}

function AiAssistants({ mcp }: { mcp: McpSetup }) {
  return (
    <section aria-labelledby="ai-heading" className="flex flex-col gap-3.5">
      <SectionHeader
        id="ai-heading"
        title="AI assistants"
        description="Connect your assistant to search the Library, read breakdowns, and save briefs, hooks, scripts and slideshows to your projects. It signs in with your Feectory account and can't delete anything."
      />
      {mcp.url === null ? (
        <McpDisabled missing={mcp.missing} />
      ) : (
        <>
          <McpServer url={mcp.url} />
          <SetupSteps url={mcp.url} />
          <ConnectedClients limits={mcp.limits} />
        </>
      )}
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

export default function ConnectionsView({ mcp }: { mcp: McpSetup }) {
  return (
    <SettingsFrame section="connections">
      <AiAssistants mcp={mcp} />
      <ContentSources />
      <WorkspaceTools />
    </SettingsFrame>
  );
}
