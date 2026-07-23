import { cn } from "@/lib/utils";
import { rssiBars } from "@/lib/format";

export function SignalBars({ rssi, className }: { rssi: number; className?: string }) {
  const bars = rssiBars(rssi);
  return (
    <span className={cn("inline-flex items-end gap-0.5", className)} title={`${rssi} dBm`}>
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn(
            "w-1 rounded-sm transition-colors",
            i === 1 && "h-1.5",
            i === 2 && "h-2.5",
            i === 3 && "h-3.5",
            i === 4 && "h-4",
            i <= bars ? "bg-foreground/80" : "bg-border",
          )}
        />
      ))}
    </span>
  );
}
