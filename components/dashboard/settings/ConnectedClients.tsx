"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { USAGE_LABELS, summarizeUsage, usageLine, utcDay, type ClientUsage, type UsageClass, type UsageRow } from "@/libs/dashboard/mcp-setup";
import { createClient } from "@/libs/supabase/client";
import { Button } from "../ui";
import { ConfirmDialog } from "../collections/shared";
import { MonoTile, SectionHeader, SettingsCard } from "./parts";

interface Grant {
  clientId: string;
  name: string;
  grantedAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Today's use of one limit, as a labelled meter.
function UsageBar({ label, value, pct }: { label: string; value: string; pct: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="font-medium text-fc-ink-2">{label}</span>
        <span className="tabular-nums text-fc-muted">{value}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-valuetext={value} className="h-1.5 overflow-hidden rounded-full bg-fc-skel-2">
        <div className="h-1.5 rounded-full bg-fc-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function connectedOn(iso: string): string {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? `Connected ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Connected";
}

// Assistants the person approved (Supabase Auth OAuth grants), with usage from
// mcp_usage. Revoking ends the client's sessions; its next call fails.
export default function ConnectedClients({ limits }: { limits: Record<UsageClass, number> }) {
  const supabase = useMemo(() => createClient(), []);
  const [grants, setGrants] = useState<Grant[] | null>(null);
  const [usage, setUsage] = useState<{ clients: Record<string, ClientUsage>; totals: Record<UsageClass, number> } | null>(null);
  const [revoking, setRevoking] = useState<Grant | null>(null);

  const load = useCallback(async () => {
    const today = utcDay();
    const since = utcDay(new Date(Date.now() - 30 * DAY_MS));
    const [grantsRes, usageRes] = await Promise.all([
      supabase.auth.oauth.listGrants(),
      supabase.from("mcp_usage").select("client_id, class, day, count, last_used_at").gte("day", since),
    ]);
    if (grantsRes.error) throw grantsRes.error;
    setGrants(
      (grantsRes.data || [])
        .map((g) => ({ clientId: g.client.id, name: g.client.name || "Unnamed assistant", grantedAt: g.granted_at }))
        .sort((a, b) => b.grantedAt.localeCompare(a.grantedAt))
    );
    // Usage is extra detail; the list still works without it.
    setUsage(usageRes.error ? null : summarizeUsage(usageRes.data as UsageRow[], today));
  }, [supabase]);

  useEffect(() => {
    load().catch((error) => {
      console.error("Could not load connected assistants", error);
      setGrants([]);
      toast.error("Could not load your connected assistants.");
    });
  }, [load]);

  const revoke = async (grant: Grant) => {
    setRevoking(null);
    const previous = grants;
    setGrants((list) => list?.filter((g) => g.clientId !== grant.clientId) ?? null);
    const { error } = await supabase.auth.oauth.revokeGrant({ clientId: grant.clientId });
    if (error) {
      setGrants(previous);
      toast.error(`Could not disconnect ${grant.name}. Try again.`);
      return;
    }
    toast.success(`${grant.name} was disconnected`);
  };

  return (
    <section aria-labelledby="clients-heading" className="flex flex-col gap-3.5">
      <SectionHeader id="clients-heading" title="Connected assistants" size="sm" description="Assistants you approved. Disconnecting one stops its access right away." />
      <SettingsCard as="ul" className="m-0 list-none px-5 py-1">
        {grants === null ? (
          <li aria-busy="true" className="py-4 text-sm text-fc-muted">
            Loading…
          </li>
        ) : grants.length === 0 ? (
          <li className="py-4 text-sm text-fc-muted">No assistants connected yet.</li>
        ) : (
          grants.map((g) => (
            <li key={g.clientId} className="flex flex-wrap items-center gap-3 border-b border-fc-line-soft py-3.5 last:border-b-0">
              <MonoTile>{g.name.slice(0, 2)}</MonoTile>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{g.name}</span>
                <span className="text-xs text-fc-muted">
                  {connectedOn(g.grantedAt)} · {usageLine(usage?.clients[g.clientId])}
                </span>
              </span>
              <Button size="sm" className="rounded-[9px]" aria-label={`Disconnect ${g.name}`} onClick={() => setRevoking(g)}>
                Disconnect
              </Button>
            </li>
          ))
        )}
      </SettingsCard>

      {usage && grants && grants.length > 0 && (
        <SettingsCard className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-5 p-5">
          {(Object.keys(USAGE_LABELS) as UsageClass[]).map((cls) => {
            const used = usage.totals[cls];
            const limit = limits[cls];
            return (
              <UsageBar
                key={cls}
                label={`${USAGE_LABELS[cls]} today`}
                value={limit ? `${used} / ${limit}` : `${used}`}
                pct={limit ? Math.min(100, Math.round((used / limit) * 100)) : 0}
              />
            );
          })}
        </SettingsCard>
      )}

      <ConfirmDialog
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={() => revoking && revoke(revoking)}
        title={`Disconnect ${revoking?.name ?? "this assistant"}?`}
        description={`${revoking?.name ?? "It"} will lose access right away. You can connect it again later from the assistant.`}
        confirmLabel="Disconnect"
      />
    </section>
  );
}
