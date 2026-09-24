import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/_shell")({
  component: ShellLayout,
});

function ShellLayout() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;

    if (!user) {
      navigate({ to: "/", replace: true });
    } else if (user.status === "suspended") {
      toast.error("Your account has been suspended. Please contact the administrator.");
      logout();
      navigate({ to: "/", replace: true });
    }
  }, [ready, user, navigate, logout]);

  if (!ready || !user || user.status === "suspended") {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">
        <div className="flex flex-col items-center gap-2">
          <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span>Loading your workspace…</span>
        </div>
      </div>
    );
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
