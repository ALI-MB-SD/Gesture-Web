import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Radio } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { BrokerStatus, BrokerStatusEvent } from "@/lib/types";
import { formatRelative, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/broker")({
  component: BrokerPage,
});

function BrokerPage() {
  const statusQ = useQuery({
    queryKey: ["broker-status"],
    queryFn: () => api<BrokerStatus>(endpoints.brokerStatus),
    refetchInterval: 10000,
  });
  const eventsQ = useQuery({
    queryKey: ["broker-status-events"],
    queryFn: () => api<BrokerStatusEvent[]>(endpoints.brokerStatusEvents),
    refetchInterval: 15000,
  });

  const status = statusQ.data;
  const connected = !!status?.connected;

  const events = useMemo(
    () => (eventsQ.data ?? []).slice().sort((a, b) => b.id - a.id).slice(0, 200),
    [eventsQ.data],
  );

  return (
    <AppShell title="Broker">
      <div className="space-y-4">
        {statusQ.error ? <ErrorState error={statusQ.error} onRetry={() => statusQ.refetch()} /> : null}

        <Card className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
          <Stat label="Status" value={connected ? "Connected" : "Disconnected"} accent={connected} danger={!connected} />
          <Stat label="Port" value={status?.port ?? "—"} />

          <Stat
            label="Last connected"
            value={status?.last_connected_at ? formatRelative(status.last_connected_at) : "—"}
          />
          <div className="flex items-center justify-end sm:col-span-1 col-span-2">
            <div className={cn(
              "inline-flex h-10 w-10 items-center justify-center rounded-xl",
              connected
                ? "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[var(--success)]"
                : "bg-destructive/10 text-destructive",
            )}>
              <Radio className="h-5 w-5" />
            </div>
          </div>
        </Card>
        {status?.subscriptions?.length ? (
          <Card className="p-5">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Subscriptions</div>
            <ul className="mt-2 space-y-1">
              {status.subscriptions.map((s) => (
                <li key={s} className="mono text-xs text-muted-foreground">{s}</li>
              ))}
            </ul>
          </Card>
        ) : null}
        {eventsQ.error ? <ErrorState error={eventsQ.error} onRetry={() => eventsQ.refetch()} /> :
          !events.length ? <EmptyState title="No broker events yet" /> : (
            <Card className="overflow-hidden p-0">
              <ul className="divide-y divide-border/70">
                {events.map((e) => (
                  <li key={e.id} className="grid grid-cols-[auto_auto_1fr_auto] items-center gap-3 px-4 py-2.5">
                    <span className="mono text-[11px] text-muted-foreground">{formatTime(e.created_at)}</span>
                    <span className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-medium",
                      e.connected
                        ? "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))]"
                        : "bg-destructive/10 text-destructive",
                    )}>{e.connected ? "connected" : "disconnected"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {e.host}:{e.port} · {e.source}{e.reason ? ` — ${e.reason}` : ""}
                    </span>
                    <span className="mono text-[11px] text-muted-foreground">{formatRelative(e.created_at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
      </div>
    </AppShell >
  );
}

function Stat({ label, value, accent, danger }: { label: string; value: React.ReactNode; accent?: boolean; danger?: boolean }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn(
        "mono mt-1 text-lg font-semibold",
        accent && "text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))]",
        danger && "text-destructive",
      )}>{value}</div>
    </div>
  );
}
