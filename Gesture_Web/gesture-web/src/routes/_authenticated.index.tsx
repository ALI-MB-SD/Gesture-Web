import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, Cpu, Radio, Target, ScrollText } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Action, BrokerStatus, CommandLog, Device } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { ErrorState } from "@/components/error-state";
import { cn } from "@/lib/utils";
import { statusBadgeClass, statusLabel } from "@/lib/status-badge";

export const Route = createFileRoute("/_authenticated/")({
  component: DashboardPage,
});

function commandTime(l: CommandLog): number {
  const iso = l.acked_at || l.sent_at || l.created_at;
  if (iso) return new Date(iso).getTime();
  if (l.timestamp_ms) return l.timestamp_ms;
  return 0;
}

function DashboardPage() {
  const devicesQ = useQuery({
    queryKey: ["devices"],
    queryFn: () => api<Device[]>(endpoints.devices),
    refetchInterval: 15000,
  });
  const logsQ = useQuery({
    queryKey: ["commands", "recent"],
    queryFn: () => api<CommandLog[]>(endpoints.commands),
    refetchInterval: 10000,
  });
  const brokerQ = useQuery({
    queryKey: ["broker-status"],
    queryFn: () => api<BrokerStatus>(endpoints.brokerStatus),
    refetchInterval: 10000,
  });
  const actionsQ = useQuery({
    queryKey: ["actions"],
    queryFn: () => api<Action[]>(endpoints.actions),
  });

  const devices = devicesQ.data ?? [];
  const logs = logsQ.data ?? [];
  const actions = actionsQ.data ?? [];

  const totalDevices = devices.length;
  const onlineCount = devices.filter((d) => (d.status ?? "").toLowerCase() === "online").length;

  // Broker inferred: any heartbeat within last 90s.
  const brokerOnline = !!brokerQ.data?.connected;

  // Today's total commands
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startTs = startOfDay.getTime();
  const todayCount = logs.filter((l) => commandTime(l) >= startTs).length;

  // Success ratio math (acked vs completed = acked+failed+timeout).
  const isSuccess = (s: string) => s === "acked";
  const isCompleted = (s: string) => ["acked", "failed", "timeout"].includes(s);
  const completed = logs.filter((l) => isCompleted(l.status.toLowerCase()));
  const successCount = completed.filter((l) => isSuccess(l.status.toLowerCase())).length;
  const successPct = completed.length ? Math.round((successCount / completed.length) * 100) : 0;

  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const actionById = new Map(actions.map((a) => [a.id, a]));

  // Per-device success stats.
  const perDevice = devices.map((d) => {
    const dLogs = completed.filter((l) => l.target_device_id === d.id);
    const ok = dLogs.filter((l) => isSuccess(l.status.toLowerCase())).length;
    const pct = dLogs.length ? Math.round((ok / dLogs.length) * 100) : 0;
    return { device: d, total: dLogs.length, ok, pct };
  }).sort((a, b) => b.total - a.total);

  const recentCommands = logs.slice().sort((a, b) => commandTime(b) - commandTime(a)).slice(0, 10);

  const anyError = devicesQ.error || logsQ.error || brokerQ.error;

  return (
    <AppShell title="Dashboard">
      <div className="space-y-6">
        {anyError ? (
          <ErrorState
            error={anyError}
            onRetry={() => { devicesQ.refetch(); logsQ.refetch(); brokerQ.refetch(); }}
          />
        ) : null}

        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi icon={<Cpu className="h-4 w-4" />} label="Devices" value={totalDevices} />
          <Kpi icon={<Activity className="h-4 w-4" />} label="Online" value={`${onlineCount}/${totalDevices || 0}`} accent={onlineCount > 0} />
          <Kpi icon={<ScrollText className="h-4 w-4" />} label="Today" value={todayCount} />
          <Kpi
            icon={<Radio className="h-4 w-4" />}
            label="Broker"
            value={brokerOnline ? "Online" : "Offline"}
            accent={brokerOnline}
            danger={!brokerOnline}
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          {/* Recent commands */}
          <Card className="p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">Recent commands</h2>
              </div>
              <span className="text-xs text-muted-foreground">Last {recentCommands.length}</span>
            </div>
            {recentCommands.length > 0 ? (
              <ul className="divide-y divide-border/70">
                {recentCommands.map((l) => {
                  const dev = l.target_device_id != null ? deviceById.get(l.target_device_id) : undefined;
                  const action = l.action_id != null ? actionById.get(l.action_id) : undefined;
                  const iso = l.acked_at || l.sent_at || l.created_at;
                  return (
                    <li key={l.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5">
                      <span className="mono text-[11px] text-muted-foreground">{iso ? formatTime(iso) : "—"}</span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{action?.action_code ?? `action #${l.action_id ?? "—"}`}</div>
                        <div className="mono truncate text-[11px] text-muted-foreground">
                          {dev?.name ?? dev?.device_id ?? "—"}
                        </div>
                      </div>
                      <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-medium", statusBadgeClass(l.status))}>{statusLabel(l.status)}</span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No commands yet.
              </p>
            )}
          </Card>

          {/* Command success */}
          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <Target className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold">Command success</h2>
            </div>

            <div className="flex flex-col items-center">
              <SuccessRing pct={successPct} />
              <div className="mt-3 text-center">
                <div className="mono text-[11px] text-muted-foreground">
                  {successCount} / {completed.length} succeeded
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-border/60 pt-4">
              <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Per device
              </div>
              {perDevice.length > 0 ? (
                perDevice.slice(0, 6).map(({ device, total, ok, pct }) => (
                  <div key={device.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium">{device.name ?? device.device_id}</span>
                      <span className="mono text-[11px] text-muted-foreground">
                        {total ? `${ok}/${total} · ${pct}%` : "—"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          total === 0 && "bg-border",
                          total > 0 && pct >= 90 && "bg-[var(--success)]",
                          total > 0 && pct < 90 && pct >= 60 && "bg-primary",
                          total > 0 && pct < 60 && "bg-destructive",
                        )}
                        style={{ width: `${total ? pct : 0}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-xs text-muted-foreground">No devices registered.</p>
              )}
            </div>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}

function SuccessRing({ pct }: { pct: number }) {
  const size = 132;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  const color = pct >= 90
    ? "var(--success)"
    : pct >= 60
      ? "var(--primary)"
      : "var(--destructive)";
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeLinecap="round"
          className="fill-none transition-all"
          stroke={color}
          strokeDasharray={`${dash} ${c - dash}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <div className="mono text-2xl font-semibold tracking-tight">{pct}%</div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground">success</div>
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, accent, danger }: { icon: React.ReactNode; label: string; value: React.ReactNode; accent?: boolean; danger?: boolean }) {
  return (
    <Card className="p-4 shadow-card">
      <div className="flex items-center gap-2 text-muted-foreground">
        <span className={cn(
          "grid h-7 w-7 place-items-center rounded-lg bg-muted",
          accent && "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[var(--success)]",
          danger && "bg-destructive/10 text-destructive",
        )}>
          {icon}
        </span>
        <span className="text-[11px] uppercase tracking-wide">{label}</span>
      </div>
      <div className="mono mt-2 text-2xl font-semibold tracking-tight">{value}</div>
    </Card>
  );
}
