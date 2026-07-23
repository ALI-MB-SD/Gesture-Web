import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorState } from "@/components/error-state";
import { EmptyState } from "@/components/empty-state";
import { api } from "@/lib/api";
import { endpoints } from "@/lib/api-endpoints";
import type { Device, DeviceStatusEvent } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/status/history")({
  component: StatusHistoryPage,
});

function todayISO() { return new Date().toISOString().slice(0, 10); }

function StatusHistoryPage() {
  const [date, setDate] = useState(todayISO());
  const [deviceId, setDeviceId] = useState<string>("");

  const devicesQ = useQuery({ queryKey: ["devices"], queryFn: () => api<Device[]>(endpoints.devices) });

  const firstId = devicesQ.data?.[0]?.id != null ? String(devicesQ.data[0].id) : "";
  const effectiveDeviceId = deviceId || firstId;
  const effectiveIdNum = effectiveDeviceId ? Number(effectiveDeviceId) : null;

  const eventsQ = useQuery({
    queryKey: ["device-status-events"],
    queryFn: () => api<DeviceStatusEvent[]>(endpoints.deviceStatusEvents),
    refetchInterval: 15000,
  });

  const dayEvents = useMemo(() => {
    if (effectiveIdNum == null) return [];
    return (eventsQ.data ?? [])
      .filter((e) => e.device_id === effectiveIdNum && e.created_at.slice(0, 10) === date)
      .slice()
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [eventsQ.data, effectiveIdNum, date]);

  const timeline = useMemo(() => buildTimeline(dayEvents, date), [dayEvents, date]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
        <Select value={effectiveDeviceId} onValueChange={setDeviceId}>
          <SelectTrigger><SelectValue placeholder="Select device" /></SelectTrigger>
          <SelectContent>
            {devicesQ.data?.map((d) => <SelectItem key={d.id} value={String(d.id)}>{d.name ?? d.device_id}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="relative">
          <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mono pl-8" />
        </div>
      </div>

      {!effectiveDeviceId ? (
        <EmptyState title="No devices" description="Add a device to view connectivity history." />
      ) : eventsQ.error ? (
        <ErrorState error={eventsQ.error} onRetry={() => eventsQ.refetch()} />
      ) : (
        <>
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
              <span>24-hour timeline</span>
              <div className="flex items-center gap-3">
                <Legend color="bg-[var(--success)]" label="Online" />
                <Legend color="bg-muted-foreground/50" label="Offline" />
                <Legend color="bg-border" label="Unknown" />
              </div>
            </div>
            <div className="flex h-8 overflow-hidden rounded-md border border-border">
              {timeline.map((seg, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-full",
                    seg.state === "online" && "bg-[var(--success)]/85",
                    seg.state === "offline" && "bg-muted-foreground/60",
                    seg.state === "unknown" && "bg-muted",
                  )}
                  style={{ width: `${seg.pct}%` }}
                  title={`${seg.state} ${seg.startLabel}–${seg.endLabel}`}
                />
              ))}
            </div>
            <div className="mono mt-1 flex justify-between text-[10px] text-muted-foreground">
              <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold">Events</h3>
            {dayEvents.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">No events on this day.</p>
            ) : (
              <ul className="divide-y divide-border/70">
                {dayEvents.map((e) => (
                  <li key={e.id} className="grid grid-cols-[auto_auto_1fr] items-center gap-3 py-2.5 text-sm">
                    <span className="mono text-[11px] text-muted-foreground">{formatTime(e.created_at)}</span>
                    <span className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-medium",
                      e.status === "online"
                        ? "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))]"
                        : "bg-muted text-muted-foreground",
                    )}>{e.status}</span>
                    <span className="text-muted-foreground">
                      Device {e.status === "online" ? "reconnected" : "went offline"} · {e.source}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className={cn("h-2 w-3 rounded-sm", color)} />{label}</span>;
}

type Segment = { state: "online" | "offline" | "unknown"; pct: number; startLabel: string; endLabel: string };

function buildTimeline(events: DeviceStatusEvent[], dateStr: string): Segment[] {
  const dayStart = new Date(`${dateStr}T00:00:00`).getTime();
  const dayEnd = dayStart + 86400_000;
  if (!events.length) return [{ state: "unknown", pct: 100, startLabel: "00:00", endLabel: "24:00" }];
  const segs: Segment[] = [];
  let cursor = dayStart;
  let state: Segment["state"] = "unknown";
  for (const e of events) {
    const t = new Date(e.created_at).getTime();
    if (t < dayStart || t > dayEnd) continue;
    if (t > cursor) segs.push(mkSeg(state, cursor, t, dayStart));
    state = e.status === "online" ? "online" : "offline";
    cursor = t;
  }
  if (cursor < dayEnd) segs.push(mkSeg(state, cursor, dayEnd, dayStart));
  return segs;
}

function mkSeg(state: Segment["state"], start: number, end: number, dayStart: number): Segment {
  const pct = ((end - start) / 86400_000) * 100;
  return { state, pct, startLabel: fmt(start - dayStart), endLabel: fmt(end - dayStart) };
}
function fmt(msFromDayStart: number) {
  const h = Math.floor(msFromDayStart / 3600_000);
  const m = Math.floor((msFromDayStart % 3600_000) / 60_000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
