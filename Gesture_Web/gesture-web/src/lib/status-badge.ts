/** Shared badge helpers for CommandEvent.status values from the FastAPI backend. */
export function statusBadgeClass(status: string): string {
  const s = (status ?? "").toLowerCase();
  if (s === "acked") return "bg-[color-mix(in_oklab,var(--success)_15%,transparent)] text-[color-mix(in_oklab,var(--success)_65%,var(--foreground))]";
  if (s === "sent") return "bg-[color-mix(in_oklab,var(--primary)_12%,transparent)] text-primary";
  if (s === "failed" || s === "timeout") return "bg-destructive/10 text-destructive";
  return "bg-muted text-muted-foreground";
}

export function statusLabel(status: string): string {
  if (!status) return "—";
  return status[0].toUpperCase() + status.slice(1);
}
