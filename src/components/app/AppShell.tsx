import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  ChevronDown,
  ClipboardCheck,
  FileBarChart,
  HeartPulse,
  Hotel,
  Landmark,
  Library,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Route,
  ShieldCheck,
  Search,
  Sun,
  Users,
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
  "Academic Sessions": CalendarDays,
  "Teacher Assignments": ClipboardCheck,
  Guardians: Users,
  Staff: Users,
  "Student Discipline": ShieldCheck,
  "Sick Bay / Health": HeartPulse,
  "Hostel / Boarding": Hotel,
  Library,
  "Inventory & Assets": Package,
  Transport: Route,
  Finance: Landmark,
  "Fee Structures": Landmark,
  "Invoices & Billing": FileBarChart,
  "Payment Receipts": BriefcaseBusiness,
  "Reports & Analytics": FileBarChart,
  Settings: ShieldCheck,
};

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { data: flags } = useLiveData(() => settingsService.getSettings().moduleFlags);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (!user) return null;
  const groups = navForRole(user.role, flags);
  return (
    <nav className="space-y-1 px-3 pt-1 pb-6">
      {groups.map((group) => (
        <div key={group.label}>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = NAV_ICONS[item.label] ?? LayoutDashboard;
              const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    onClick={onNavigate}
                    activeProps={{
                      className: "!bg-amber-400 !text-slate-950",
                    }}
                    className={cn(
                      "flex h-9 items-center justify-between gap-3 rounded-lg px-2.5 text-[12px] text-sidebar-foreground/85 transition-all duration-200 hover:bg-white/10 hover:text-white",
                      active &&
                        "!bg-amber-300 text-slate-950 font-semibold shadow-[0_8px_22px_rgba(216,165,45,.22)]",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="grid size-6 place-items-center rounded-md bg-white/5 text-current">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      {item.label}
                    </span>
                    {["Students", "Academics"].includes(item.label) ? (
                      <ChevronRight className="size-3.5 opacity-60" aria-hidden />
                    ) : null}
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
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center gap-1 px-3 py-2 text-center",
        className,
      )}
    >
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl border border-amber-300/25 bg-white/5 text-amber-300 shadow-[0_12px_30px_rgba(0,0,0,.18)]">
        <GraduationCap className="size-11" strokeWidth={1.35} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="truncate font-serif text-[22px] font-semibold leading-none text-sidebar-foreground">
          SchoolBloom
        </p>
        <p className="mt-2 truncate text-[8px] font-semibold uppercase tracking-[0.14em] text-amber-300">
          Westbridge Academy
        </p>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("schoolbloom-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const enabled = savedTheme ? savedTheme === "dark" : prefersDark;
    setDarkMode(enabled);
    document.documentElement.classList.toggle("dark", enabled);
  }, []);

  function toggleTheme() {
    const enabled = !darkMode;
    setDarkMode(enabled);
    document.documentElement.classList.toggle("dark", enabled);
    window.localStorage.setItem("schoolbloom-theme", enabled ? "dark" : "light");
  }

  const { data: meta } = useLiveData(
    () => ({
      unread: user ? notificationService.unreadCount(user.role) : 0,
      term: sessionService.currentTerm()?.name ?? "",
      session: sessionService.currentSession()?.name ?? "",
      school: settingsService.getSchool().name,
      flags: settingsService.getSettings().moduleFlags,
    }),
    [user?.role],
  );

  const crumbs = pathname.split("/").filter(Boolean);
  const searchResults = useMemo(() => {
    if (!user || !searchQuery.trim()) return [];
    const query = searchQuery.trim().toLowerCase();
    return navForRole(user.role, meta?.flags)
      .flatMap((group) => group.items)
      .filter((item) => item.label.toLowerCase().includes(query))
      .slice(0, 7);
  }, [meta, searchQuery, user]);

  return (
    <div className="min-h-screen bg-muted/25">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[230px] flex-col border-r border-amber-300/10 bg-[radial-gradient(circle_at_top,_rgba(216,165,45,.12),_transparent_32%),linear-gradient(180deg,#132a4d_0%,#07162f_58%,#061127_100%)] shadow-[18px_0_55px_rgba(15,23,42,0.16)] lg:flex">
        <div className="flex h-[154px] shrink-0 items-center border-b border-amber-300/15">
          <Brand className="px-0 py-0" />
        </div>
        <ScrollArea className="flex-1">
          <NavList />
        </ScrollArea>
        <div className="relative mx-3 mb-10 h-[168px] overflow-hidden rounded-xl border border-white/10">
          <img
            src="/dashboard-sidebar.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071a38]/95 via-[#071a38]/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-3 text-center">
            <p className="text-sm font-semibold text-white">{meta?.school}</p>
            <p className="mt-1 text-[9px] italic text-white/85">
              Inspiring Minds,
              <br />
              Building Possibilities.
            </p>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[230px]">
        <header className="no-print sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-border/70 bg-background/90 px-3 sm:px-5 backdrop-blur-xl">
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
            <SheetContent side="left" className="w-80 bg-sidebar p-0 text-sidebar-foreground">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <Brand />
              <div className="border-b border-sidebar-border/80 px-4 pb-3">
                <div className="rounded-xl bg-white/5 px-3 py-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/55">
                    active school
                  </p>
                  <p className="mt-1 truncate text-sm font-medium text-sidebar-foreground">
                    {meta?.school}
                  </p>
                </div>
              </div>
              <ScrollArea className="h-[calc(100vh-120px)]">
                <NavList onNavigate={() => setOpen(false)} />
              </ScrollArea>
            </SheetContent>
          </Sheet>

          <div className="relative hidden w-full max-w-[520px] shrink-0 md:block">
            <Search className="absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && searchResults[0]) {
                  navigate({ to: searchResults[0].to });
                  setSearchQuery("");
                }
                if (event.key === "Escape") setSearchFocused(false);
              }}
              className="h-[42px] w-full rounded-xl border border-transparent bg-muted/55 pl-10 pr-4 text-sm outline-none transition focus:border-primary/30 focus:bg-background focus:ring-4 focus:ring-primary/5"
              placeholder="Search features..."
              aria-label="Search features"
            />
            {searchFocused && searchQuery.trim() ? (
              <div className="absolute inset-x-0 top-[48px] overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
                {searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <button
                      type="button"
                      key={item.to}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        navigate({ to: item.to });
                        setSearchQuery("");
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-muted"
                    >
                      {item.label}
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-3 text-sm text-muted-foreground">No features found</p>
                )}
              </div>
            ) : null}
          </div>
          <div className="min-w-0 flex-1 md:hidden">
            <p className="truncate text-sm font-semibold capitalize text-foreground">
              {crumbs.length ? crumbs.join(" / ").replace(/-/g, " ") : "Dashboard"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Search"
            aria-expanded={mobileSearchOpen}
            onClick={() => setMobileSearchOpen((current) => !current)}
            className="md:hidden rounded-full"
          >
            <Search className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            onClick={() => navigate({ to: "/notifications" })}
            className="relative ml-auto rounded-full border border-border/80 bg-background shadow-sm"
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
              <Button
                variant="ghost"
                className="gap-2 rounded-full border border-border/80 bg-background px-2 shadow-sm"
              >
                <span className="grid size-8 place-items-center rounded-full bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-500/15 dark:text-emerald-300">
                  <UserRound className="size-4" />
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-medium leading-tight">{user?.name}</span>
                  <span className="block text-[11px] leading-tight text-muted-foreground">
                    {user ? ROLE_LABELS[user.role] : ""}
                  </span>
                </span>
                <ChevronDown className="size-3.5 text-muted-foreground" />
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
          <Button
            variant="ghost"
            size="icon"
            aria-label={darkMode ? "Use light theme" : "Use dark theme"}
            onClick={toggleTheme}
            className="rounded-full"
          >
            {darkMode ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </Button>
        </header>

        {mobileSearchOpen ? (
          <div className="no-print fixed inset-x-0 top-[72px] z-50 border-b border-border bg-background p-3 shadow-xl md:hidden">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && searchResults[0]) {
                    navigate({ to: searchResults[0].to });
                    setSearchQuery("");
                    setMobileSearchOpen(false);
                  }
                  if (event.key === "Escape") setMobileSearchOpen(false);
                }}
                className="h-11 w-full rounded-xl border border-border bg-muted/50 pl-10 pr-10 text-sm outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/5"
                placeholder="Search features..."
                aria-label="Search features"
              />
            </div>
            {searchQuery.trim() ? (
              <div className="mt-2 max-h-[55vh] overflow-y-auto rounded-xl border border-border bg-popover">
                {searchResults.length > 0 ? (
                  searchResults.map((item) => (
                    <button
                      type="button"
                      key={item.to}
                      onClick={() => {
                        navigate({ to: item.to });
                        setSearchQuery("");
                        setMobileSearchOpen(false);
                      }}
                      className="flex w-full items-center justify-between border-b border-border/60 px-4 py-3 text-left text-sm last:border-0"
                    >
                      {item.label}
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </button>
                  ))
                ) : (
                  <p className="px-4 py-3 text-sm text-muted-foreground">No features found</p>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[92rem] space-y-4 px-3 pt-3 pb-5 sm:px-5 sm:pb-6">
          {children}
        </main>
      </div>
    </div>
  );
}
