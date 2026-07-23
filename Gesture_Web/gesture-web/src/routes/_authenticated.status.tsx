import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/status")({
  component: StatusLayout,
});

function StatusLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const tabs = [
    { to: "/status", label: "Live" },
    { to: "/status/history", label: "History" },
  ] as const;
  return (
    <AppShell title="Device status">
      <div className="mb-4 inline-flex rounded-lg border border-border bg-muted/50 p-1">
        {tabs.map((t) => {
          const active = t.to === "/status" ? path === "/status" : path.startsWith(t.to);
          return (
            <Link
              key={t.to}
              to={t.to}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                active ? "bg-background text-foreground shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
      <Outlet />
    </AppShell>
  );
}
