import { useWsState } from "@/lib/ws";
import { cn } from "@/lib/utils";

export function LiveIndicator({ className }: { className?: string }) {
  const state = useWsState();
  const color =
    state === "open" ? "bg-[var(--success)]" : state === "connecting" ? "bg-[var(--warning)]" : "bg-muted-foreground/50";
  const label = state === "open" ? "Live" : state === "connecting" ? "Connecting" : "Offline";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", color, state === "open" && "pulse-dot text-[var(--success)]")} />
      {label}
    </span>
  );
}
