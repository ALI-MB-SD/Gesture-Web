import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { clearToken } from "@/lib/auth";
import { stopLiveChannel } from "@/lib/ws";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const navigate = useNavigate();

  function signOut() {
    clearToken();
    stopLiveChannel();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <AppShell title="Settings">
      <div className="mx-auto max-w-xl space-y-4">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Session</h2>
          <p className="mt-1 text-xs text-muted-foreground">Sign out and return to the login screen.</p>
          <Button variant="outline" className="mt-4 gap-1.5" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}
