import { Outlet, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { authService } from "@/services/authService";
import { canAccess } from "@/lib/nav";

export const Route = createFileRoute("/_shell")({
  beforeLoad: async ({ location }) => {
    const user = await authService.resolveInitialUser();
    if (!user) {
      throw redirect({ to: "/login", replace: true });
    }
    if (!canAccess(user.role, location.pathname)) {
      throw redirect({ to: "/dashboard", replace: true });
    }
  },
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
      <div className="grid min-h-screen place-items-center bg-[#07162f] text-sm text-blue-100">
        <div className="flex flex-col items-center gap-3">
          <div className="size-8 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
          <span>Loading your SchoolBloom workspace…</span>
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
