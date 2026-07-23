import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, Hand, Cpu, ScrollText, Radar, Radio, Settings, LogOut, Menu, User } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { clearToken, getUsername } from "@/lib/auth";
import { stopLiveChannel } from "@/lib/ws";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const primary = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/actions", label: "Actions", icon: Hand },
  { to: "/devices", label: "Devices", icon: Cpu },
  { to: "/logs", label: "Logs", icon: ScrollText },
  { to: "/status", label: "Status", icon: Radar },
] as const;

const secondary = [
  { to: "/broker", label: "Broker", icon: Radio },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children, title }: { children: ReactNode; title: string }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const username = getUsername() ?? "guest";

  function signOut() {
    clearToken();
    stopLiveChannel();
    window.location.href = "/auth";
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Sidebar (md+) */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border/70 bg-sidebar px-3 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground text-sm font-bold">G</div>
          <div className="min-w-0">
            <div className="text-sm font-semibold leading-tight">Gesture Admin</div>
            <div className="text-[11px] text-muted-foreground">Control panel</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5">
          {[...primary, ...secondary].map((item) => (
            <NavRow key={item.to} item={item} pathname={pathname} />
          ))}
        </nav>
      </aside>

      {/* Main */}
      <div className="md:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border/70 bg-background/85 px-3 backdrop-blur-md md:px-8">
          {/* Mobile burger */}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 p-0">
              <SheetHeader className="border-b border-border/70 p-4">
                <SheetTitle className="flex items-center gap-2 text-left">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground text-sm font-bold">G</div>
                  <span>Gesture Admin</span>
                </SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col gap-0.5 p-3">
                {[...primary, ...secondary].map((item) => (
                  <NavRow key={item.to} item={item} pathname={pathname} onClick={() => setOpen(false)} />
                ))}
              </nav>
            </SheetContent>
          </Sheet>
          <h1 className="truncate text-base font-semibold tracking-tight md:text-lg">{title}</h1>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 px-2 text-sm">
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">Hello, <span className="font-medium">Admin</span></span>
                  <span className="sm:hidden font-medium">{username}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuLabel className="text-xs text-muted-foreground">Signed in as<br /><span className="text-foreground">Admin</span></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive">
                  <LogOut className="mr-0 h-4 w-4" /> Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 pb-10 pt-5 md:px-8">{children}</main>
      </div>
    </div>
  );
}

function NavRow({
  item,
  pathname,
  onClick,
}: {
  item: { to: string; label: string; icon: React.ComponentType<{ className?: string }> };
  pathname: string;
  onClick?: () => void;
}) {
  const active = isActive(pathname, item.to);
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
        active
          ? "bg-accent text-accent-foreground font-medium"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function isActive(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(to + "/");
}
