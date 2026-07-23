import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Cpu, Loader2, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { StatusPill } from "@/components/status-pill";
import { SignalBars } from "@/components/signal-bars";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Device, DeviceTelemetryEvent } from "@/lib/types";
import { formatRelative, formatUptime } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/devices")({
  component: DevicesPage,
});

function DevicesPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [name, setName] = useState("");
  const [deviceType, setDeviceType] = useState("");

  const devicesQ = useQuery({
    queryKey: ["devices"],
    queryFn: () => api<Device[]>(endpoints.devices),
    refetchInterval: 15000,
  });
  const telemetryQ = useQuery({
    queryKey: ["device-telemetry-events"],
    queryFn: () => api<DeviceTelemetryEvent[]>(endpoints.deviceTelemetryEvents),
    refetchInterval: 10000,
  });

  // A device counts as truly online only if it reported a heartbeat within the
  // last 120s. The backend `status` flag can go stale when devices crash
  // without publishing an offline LWT.
  const ONLINE_WINDOW_MS = 120_000;
  const latestBeatByDevice = new Map<number, number>();
  for (const t of telemetryQ.data ?? []) {
    const ts = new Date(t.created_at).getTime();
    const prev = latestBeatByDevice.get(t.device_id) ?? 0;
    if (ts > prev) latestBeatByDevice.set(t.device_id, ts);
  }

  const create = useMutation({
    mutationFn: (payload: { device_id: string; name: string; device_type?: string }) =>
      api<Device>(endpoints.devices, { method: "POST", body: payload }),
    onSuccess: () => {
      toast.success("Device added");
      qc.invalidateQueries({ queryKey: ["devices"] });
      setOpen(false); setDeviceId(""); setName(""); setDeviceType("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!deviceId.trim()) return toast.error("Device ID is required.");
    create.mutate({
      device_id: deviceId.trim(),
      name: name.trim(),
      device_type: deviceType.trim() || undefined,
    });
  }

  return (
    <AppShell title="Devices">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Register devices that will receive MQTT commands.</p>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> Add device</Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl md:max-w-md md:mx-auto">
              <SheetHeader><SheetTitle>New device</SheetTitle></SheetHeader>
              <form onSubmit={submit} className="mt-4 space-y-4 px-4 pb-4 md:px-0">
                <div className="space-y-1.5">
                  <Label htmlFor="device-id">Device ID</Label>
                  <Input id="device-id" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} placeholder="lamp-01" className="mono" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="device-name">Name</Label>
                  <Input id="device-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Living Room Lamp" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="device-type">Type (optional)</Label>
                  <Input id="device-type" value={deviceType} onChange={(e) => setDeviceType(e.target.value)} placeholder="lamp" />
                </div>
                <SheetFooter className="mt-2 flex-row justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={create.isPending}>
                    {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
                  </Button>
                </SheetFooter>
              </form>
            </SheetContent>
          </Sheet>
        </div>

        {devicesQ.error ? <ErrorState error={devicesQ.error} onRetry={() => devicesQ.refetch()} /> : null}

        {devicesQ.data?.length === 0 ? (
          <EmptyState
            icon={<Cpu className="h-8 w-8" />}
            title="No devices yet"
            description="Add your first device to start routing commands from gestures."
            action={<Button size="sm" onClick={() => setOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Add device</Button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {devicesQ.data?.map((d) => {
              const backendOnline = (d.status ?? "").toLowerCase() === "online";
              const lastBeat = latestBeatByDevice.get(d.id) ?? 0;
              const beatFresh = lastBeat > 0 && Date.now() - lastBeat < ONLINE_WINDOW_MS;
              const online = backendOnline && beatFresh;
              const rssi = d.current_wifi_rssi ?? null;
              const uptime = d.current_uptime_seconds ?? null;
              const lastSeen = lastBeat ? new Date(lastBeat).toISOString() : (d.status_changed_at ?? d.online_since ?? d.offline_at ?? null);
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
                        {rssi != null ? <SignalBars rssi={rssi} /> : <span className="mono">—</span>}
                        {rssi != null ? <span className="mono">{rssi}</span> : null}
                      </div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wide">Uptime</div>
                      <div className="mono mt-1 text-foreground">{uptime != null ? formatUptime(uptime) : "—"}</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wide">Seen</div>
                      <div className="mono mt-1 text-foreground">{lastSeen ? formatRelative(lastSeen) : "—"}</div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
