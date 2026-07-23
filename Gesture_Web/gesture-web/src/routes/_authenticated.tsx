import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useEffect } from "react";
import { startLiveChannel, stopLiveChannel } from "@/lib/ws";
import { initTheme } from "@/lib/theme";
import { isAuthenticated } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: ({ location }) => {
    if (!isAuthenticated()) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  useEffect(() => {
    initTheme();
    startLiveChannel();
    return () => stopLiveChannel();
  }, []);

  return <Outlet />;
}
