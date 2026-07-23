import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Radar } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/status-pill";
import { SignalBars } from "@/components/signal-bars";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Device } from "@/lib/types";
import { formatRelative, formatUptime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/status/")({
  component: StatusLivePage,
});

function StatusLivePage() {
  const devicesQ = useQuery({
    queryKey: ["devices"],
    queryFn: () => api<Device[]>(endpoints.devices),
    refetchInterval: 10000,
  });

  if (devicesQ.error) return <ErrorState error={devicesQ.error} onRetry={() => devicesQ.refetch()} />;

  const list = devicesQ.data ?? [];
  if (!list.length && !devicesQ.isLoading) {
    return <EmptyState icon={<Radar className="h-8 w-8" />} title="No devices yet" description="Register a device to see live status." />;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {list.map((d) => {
        const online = (d.status ?? "").toLowerCase() === "online";
        const rssi = d.current_wifi_rssi ?? null;
        const uptime = d.current_uptime_seconds ?? null;
        const seen = d.status_changed_at ?? d.online_since ?? d.offline_at ?? null;
        return (
          <Card key={d.id} className="p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{d.name ?? d.device_id}</div>
                <div className="mono truncate text-[11px] text-muted-foreground">{d.device_id}</div>
              </div>
              <StatusPill online={online} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
              <div>
                <div className="uppercase tracking-wide">Signal</div>
                <div className="mt-1 flex items-center gap-1.5">
                  {rssi != null ? <><SignalBars rssi={rssi} /> <span className="mono text-foreground">{rssi}</span></> : <span className="mono">—</span>}
                </div>
              </div>
              <div>
                <div className="uppercase tracking-wide">Uptime</div>
                <div className="mono mt-1 text-foreground">{uptime != null ? formatUptime(uptime) : "—"}</div>
              </div>
              <div>
                <div className="uppercase tracking-wide">Seen</div>
                <div className="mono mt-1 text-foreground">{seen ? formatRelative(seen) : "—"}</div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
