import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { Bell, GraduationCap, LogOut, Menu, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { navForRole } from "@/lib/nav";
import { ROLE_LABELS } from "@/types";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notificationService } from "@/services/notificationService";
import { settingsService, sessionService } from "@/services/schoolService";
import { useLiveData } from "@/hooks/useLiveData";
import { cn } from "@/lib/utils";

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { data: flags } = useLiveData(() => settingsService.getSettings().moduleFlags);
  if (!user) return null;
  const groups = navForRole(user.role, flags);
  return (
    <nav className="space-y-5 px-3 pb-8">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onNavigate}
                  className="block rounded-md px-2 py-2 text-sm text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                  activeOptions={{ exact: item.to === "/attendance" }}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2 px-4 py-4", className)}>
      <span className="grid size-9 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-sidebar-foreground">GISS Portal</p>
        <p className="truncate text-xs text-sidebar-foreground/60">Gombe Int’l Sec. School</p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const { data: meta } = useLiveData(
    () => ({
      unread: user ? notificationService.unreadCount(user.role) : 0,
      term: sessionService.currentTerm()?.name ?? "",
      session: sessionService.currentSession()?.name ?? "",
      school: settingsService.getSchool().name,
    }),
    [user?.role],
  );

  const crumbs = pathname.split("/").filter(Boolean);

  return (
    <div className="min-h-screen bg-muted/30">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Brand />
        <ScrollArea className="flex-1">
          <NavList />
        </ScrollArea>
      </aside>

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 bg-sidebar p-0 text-sidebar-foreground">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Brand />
              <ScrollArea className="h-[calc(100vh-72px)]">
                <NavList onNavigate={() => setOpen(false)} />
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium capitalize">
              {crumbs.length ? crumbs.join(" / ").replace(/-/g, " ") : "Dashboard"}
            </p>
            <p className="hidden truncate text-xs text-muted-foreground sm:block">
              {meta?.session} · {meta?.term}
            </p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            onClick={() => navigate({ to: "/notifications" })}
            className="relative"
          >
            <Bell className="size-5" />
            {meta && meta.unread > 0 ? (
              <Badge className="absolute -right-0.5 -top-0.5 size-4 justify-center rounded-full p-0 text-[10px]">
                {meta.unread}
              </Badge>
            ) : null}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <span className="grid size-7 place-items-center rounded-full bg-primary/10 text-primary">
                  <UserRound className="size-4" />
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm leading-tight">{user?.name}</span>
                  <span className="block text-xs leading-tight text-muted-foreground">
                    {user ? ROLE_LABELS[user.role] : ""}
                  </span>
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="truncate">{user?.email}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate({ to: "/profile" })}>
                My profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  logout();
                  navigate({ to: "/", replace: true });
                }}
              >
                <LogOut className="mr-2 size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-7xl space-y-6 p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
