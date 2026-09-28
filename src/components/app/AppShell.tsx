import { useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
} from "lucide-react";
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

const NAV_ICONS: Record<string, typeof LayoutDashboard> = {
  Dashboard: LayoutDashboard,
  Notifications: Bell,
  Calendar: CalendarDays,
  Announcements: BookOpen,
  Students: GraduationCap,
  Admissions: BriefcaseBusiness,
  Timetable: CalendarDays,
  Classes: GraduationCap,
  Teachers: UserRound,
  Attendance: ShieldCheck,
  Results: BookOpen,
  "Report Cards": BookOpen,
  Finance: BriefcaseBusiness,
  Settings: ShieldCheck,
};

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { data: flags } = useLiveData(() => settingsService.getSettings().moduleFlags);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (!user) return null;
  const groups = navForRole(user.role, flags);
  return (
    <nav className="space-y-5 px-3 pb-8">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/50">
            {group.label}
          </p>
          <ul className="space-y-1.5">
            {group.items.map((item) => {
              const Icon = NAV_ICONS[item.label] ?? LayoutDashboard;
              const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    activeProps={{ className: "!bg-sidebar-accent !text-sidebar-accent-foreground" }}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-sm text-sidebar-foreground/80 transition-all duration-200 hover:bg-sidebar-accent/80 hover:text-sidebar-accent-foreground",
                      active &&
                        "bg-sidebar-accent text-sidebar-accent-foreground font-medium shadow-sm",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="grid size-6 place-items-center rounded-md bg-white/5 text-current">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      {item.label}
                    </span>
                    <ChevronRight className="size-3.5 opacity-60" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 px-4 py-4", className)}>
      <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-teal-600 text-primary-foreground shadow-sm shadow-primary/20">
        <GraduationCap className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/60">
          SchoolBloom
        </p>
        <p className="truncate text-sm font-semibold text-sidebar-foreground">Suite Portal</p>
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
    <div className="min-h-screen bg-muted/25">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-sidebar-border bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_45%),linear-gradient(180deg,#0f172a_0%,#111827_100%)] shadow-[0_0_0_1px_rgba(255,255,255,0.02)] lg:flex">
        <div className="border-b border-white/10 px-4 py-4">
          <Brand className="px-0 py-0" />
        </div>
        <div className="border-b border-white/10 px-4 pb-3 pt-3">
          <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-sm">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/55">
              active school
            </p>
            <p className="mt-1 truncate text-sm font-medium text-sidebar-foreground">{meta?.school}</p>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <NavList />
        </ScrollArea>
      </aside>

      <div className="lg:pl-72">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border/80 bg-background/85 px-3 backdrop-blur-xl sm:px-6">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 bg-sidebar p-0 text-sidebar-foreground">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Brand />
              <div className="border-b border-sidebar-border/80 px-4 pb-3">
                <div className="rounded-xl bg-white/5 px-3 py-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/55">
                    active school
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sidebar-foreground">{meta?.school}</p>
                </div>
              </div>
              <ScrollArea className="h-[calc(100vh-120px)]">
                <NavList onNavigate={() => setOpen(false)} />
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold capitalize text-foreground">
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
            className="relative rounded-full border border-border/80 bg-background shadow-sm"
          >
            <Bell className="size-5" />
            {meta && meta.unread > 0 ? (
              <Badge className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full p-0 text-[9px]">
                {meta.unread}
              </Badge>
            ) : null}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 rounded-full border border-border/80 bg-background px-2 shadow-sm">
                <span className="grid size-8 place-items-center rounded-full bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-500/15 dark:text-emerald-300">
                  <UserRound className="size-4" />
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-medium leading-tight">{user?.name}</span>
                  <span className="block text-[11px] leading-tight text-muted-foreground">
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
