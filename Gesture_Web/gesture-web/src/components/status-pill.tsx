import { cn } from "@/lib/utils";

export function StatusPill({ online, className }: { online: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
        online
          ? "border-[color-mix(in_oklab,var(--success)_40%,transparent)] bg-[color-mix(in_oklab,var(--success)_10%,transparent)] text-[color-mix(in_oklab,var(--success)_60%,var(--foreground))]"
          : "border-border bg-muted text-muted-foreground",
        className,
      )}
    >
      <span className="relative inline-flex h-1.5 w-1.5">
        <span
          className={cn(
            "inline-block h-1.5 w-1.5 rounded-full",
            online ? "bg-[var(--success)] pulse-dot" : "bg-muted-foreground/60",
          )}
        />
      </span>
      {online ? "Online" : "Offline"}
    </span>
  );
}
