import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ScrollText, Cpu, Radio } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Action, BrokerStatusEvent, CommandLog, Device, DeviceStatusEvent } from "@/lib/types";
import { formatTime, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { statusBadgeClass, statusLabel } from "@/lib/status-badge";

export const Route = createFileRoute("/_authenticated/logs")({
  component: LogsPage,
});

type LogKind = "commands" | "devices" | "broker";

function commandTimeIso(l: CommandLog): string {
  if (l.acked_at) return l.acked_at;
  if (l.sent_at) return l.sent_at;
  if (l.created_at) return l.created_at;
  if (l.timestamp_ms) return new Date(l.timestamp_ms).toISOString();
  return "";
}

function LogsPage() {
  const [kind, setKind] = useState<LogKind>("commands");

  return (
    <AppShell title="Logs">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">Browse activity across your control plane.</p>
          <Select value={kind} onValueChange={(v) => setKind(v as LogKind)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="commands">
                <span className="inline-flex items-center gap-2"><ScrollText className="h-3.5 w-3.5" /> Commands</span>
              </SelectItem>
              <SelectItem value="devices">
                <span className="inline-flex items-center gap-2"><Cpu className="h-3.5 w-3.5" /> Devices</span>
              </SelectItem>
              <SelectItem value="broker">
                <span className="inline-flex items-center gap-2"><Radio className="h-3.5 w-3.5" /> Broker</span>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {kind === "commands" && <CommandsLog />}
        {kind === "devices" && <DevicesLog />}
        {kind === "broker" && <BrokerLog />}
      </div>
    </AppShell>
  );
}

function CommandsLog() {
  const [deviceId, setDeviceId] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<CommandLog | null>(null);

  const devicesQ = useQuery({ queryKey: ["devices"], queryFn: () => api<Device[]>(endpoints.devices) });
  const actionsQ = useQuery({ queryKey: ["actions"], queryFn: () => api<Action[]>(endpoints.actions) });
  const logsQ = useQuery({
    queryKey: ["commands"],
    queryFn: () => api<CommandLog[]>(endpoints.commands),
    refetchInterval: 10000,
  });

  const deviceById = new Map((devicesQ.data ?? []).map((d) => [d.id, d]));
  const actionById = new Map((actionsQ.data ?? []).map((a) => [a.id, a]));

  const filtered = (logsQ.data ?? [])
    .slice()
    .sort((a, b) => b.id - a.id)
    .filter((l) => {
      if (deviceId !== "all" && String(l.target_device_id) !== deviceId) return false;
      if (status !== "all" && (l.status ?? "").toLowerCase() !== status) return false;
      if (!q) return true;
      const s = q.toLowerCase();
      const dev = l.target_device_id != null ? deviceById.get(l.target_device_id) : undefined;
      const action = l.action_id != null ? actionById.get(l.action_id) : undefined;
      return (
        (action?.action_code ?? "").toLowerCase().includes(s) ||
        (action?.description ?? "").toLowerCase().includes(s) ||
        l.event_id.toLowerCase().includes(s) ||
        (dev?.device_id ?? "").toLowerCase().includes(s) ||
        (dev?.name ?? "").toLowerCase().includes(s)
      );
    });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_auto]">
        <Input placeholder="Search action, device, or event id…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={deviceId} onValueChange={setDeviceId}>
          <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="Device" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All devices</SelectItem>
            {devicesQ.data?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name ?? d.device_id}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="acked">Acked</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
            <SelectItem value="timeout">Timeout</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {logsQ.error ? <ErrorState error={logsQ.error} onRetry={() => logsQ.refetch()} /> : null}

      {filtered.length === 0 && !logsQ.isLoading ? (
        <EmptyState icon={<ScrollText className="h-8 w-8" />} title="No commands match" description="Adjust filters or trigger a gesture." />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-border/70">
            {filtered.map((l) => {
              const dev = l.target_device_id != null ? deviceById.get(l.target_device_id) : undefined;
              const action = l.action_id != null ? actionById.get(l.action_id) : undefined;
              const iso = commandTimeIso(l);
              return (
                <li key={l.id}>
                  <button
                    onClick={() => setSelected(l)}
                    className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
                  >
                    <span className="mono w-16 text-[11px] text-muted-foreground">{iso ? formatTime(iso) : "—"}</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{action?.action_code ?? `action #${l.action_id ?? "—"}`}</div>
                      <div className="mono truncate text-[11px] text-muted-foreground">
                        {dev?.name ?? dev?.device_id ?? "—"}
                      </div>
                    </div>
                    <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", statusBadgeClass(l.status))}>{statusLabel(l.status)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Dialog open={!!selected} onOpenChange={(o: boolean) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl">
          {selected && (() => {
            const dev = selected.target_device_id != null ? deviceById.get(selected.target_device_id) : undefined;
            const action = selected.action_id != null ? actionById.get(selected.action_id) : undefined;
            const iso = commandTimeIso(selected);
            return (
              <>
                <DialogHeader><DialogTitle>Command detail</DialogTitle></DialogHeader>
                <dl className="mt-4 space-y-3 text-sm">
                  <Row k="Action" v={<span className="mono">{action?.action_code ?? `#${selected.action_id ?? "—"}`}</span>} />
                  {action?.description ? <Row k="Description" v={<span>{action.description}</span>} /> : null}
                  <Row k="Gesture" v={<span className="mono text-xs text-muted-foreground">{selected.pose} + {selected.motion}</span>} />
                  <Row k="Device" v={<span className="mono">{dev?.name ?? dev?.device_id ?? "—"}</span>} />
                  <Row k="Status" v={<span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", statusBadgeClass(selected.status))}>{statusLabel(selected.status)}</span>} />
                  <Row k="Event ID" v={<span className="mono text-xs break-all">{selected.event_id}</span>} />
                  {iso ? <Row k="Time" v={<span className="mono">{new Date(iso).toLocaleString()}</span>} /> : null}
                  {selected.sent_at ? <Row k="Sent" v={<span className="mono text-xs">{new Date(selected.sent_at).toLocaleString()}</span>} /> : null}
                  {selected.acked_at ? <Row k="Acked" v={<span className="mono text-xs">{new Date(selected.acked_at).toLocaleString()}</span>} /> : null}
                </dl>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DevicesLog() {
  const devicesQ = useQuery({ queryKey: ["devices"], queryFn: () => api<Device[]>(endpoints.devices) });
  const eventsQ = useQuery({
    queryKey: ["device-status-events"],
    queryFn: () => api<DeviceStatusEvent[]>(endpoints.deviceStatusEvents),
    refetchInterval: 10000,
  });
  const [deviceId, setDeviceId] = useState<string>("all");

  const deviceById = new Map((devicesQ.data ?? []).map((d) => [d.id, d]));
  const events = (eventsQ.data ?? [])
    .slice()
    .sort((a, b) => b.id - a.id)
    .filter((e) => deviceId === "all" || String(e.device_id) === deviceId);

  return (
    <div className="space-y-4">
      <Select value={deviceId} onValueChange={setDeviceId}>
        <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Device" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All devices</SelectItem>
          {devicesQ.data?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name ?? d.device_id}</SelectItem>)}
        </SelectContent>
      </Select>

      {eventsQ.error ? <ErrorState error={eventsQ.error} onRetry={() => eventsQ.refetch()} /> : null}

      {events.length === 0 && !eventsQ.isLoading ? (
        <EmptyState icon={<Cpu className="h-8 w-8" />} title="No device events" description="Online/offline transitions will show up here." />
      ) : (
        <Card className="overflow-hidden p-0">
          <ul className="divide-y divide-border/70">
            {events.map((e) => {
              const dev = deviceById.get(e.device_id);
              const online = e.status === "online";
              return (
                <li key={e.id} className="grid grid-cols-[auto_auto_1fr_auto] items-center gap-3 px-4 py-2.5">
                  <span className="mono text-[11px] text-muted-foreground">{formatTime(e.created_at)}</span>
                  <span className={cn(
                    "rounded-md px-2 py-0.5 text-[11px] font-medium",
                    online
                      ? "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))]"
                      : "bg-destructive/10 text-destructive",
                  )}>{e.status}</span>
                  <span className="truncate text-sm">
                    <span className="font-medium">{dev?.name ?? dev?.device_id ?? `#${e.device_id}`}</span>
                    <span className="ml-2 text-[11px] text-muted-foreground">via {e.source}</span>
                  </span>
                  <span className="mono text-[11px] text-muted-foreground">{formatRelative(e.created_at)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}

function BrokerLog() {
  const eventsQ = useQuery({
    queryKey: ["broker-status-events"],
    queryFn: () => api<BrokerStatusEvent[]>(endpoints.brokerStatusEvents),
    refetchInterval: 15000,
  });
  const events = useMemo(
    () => (eventsQ.data ?? []).slice().sort((a, b) => b.id - a.id).slice(0, 300),
    [eventsQ.data],
  );

  return (
    <div className="space-y-4">
      {eventsQ.error ? <ErrorState error={eventsQ.error} onRetry={() => eventsQ.refetch()} /> : null}
      {events.length === 0 && !eventsQ.isLoading ? (
        <EmptyState icon={<Radio className="h-8 w-8" />} title="No broker events" description="Broker connect/disconnect events will show up here." />
      ) : (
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
                <span className="truncate text-sm">
                  <span className="font-medium">{e.host}:{e.port}</span>
                  <span className="ml-2 text-[11px] text-muted-foreground">
                    via {e.source}{e.reason ? ` — ${e.reason}` : ""}
                  </span>
                </span>
                <span className="mono text-[11px] text-muted-foreground">{formatRelative(e.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_1fr] gap-3">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
