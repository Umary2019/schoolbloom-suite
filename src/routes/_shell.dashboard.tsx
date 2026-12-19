import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  School,
  Sparkles,
  UserCheck,
  UserX,
  Users,
  UserRound,
  ChevronRight,
  Rocket,
  Trophy,
  UserPlus,
  CalendarCheck,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { dashboardService } from "@/services/dashboardService";
import { scoreService } from "@/services/scoreService";
import { resultService } from "@/services/resultService";
import { attendanceService } from "@/services/attendanceService";
import { sessionService } from "@/services/schoolService";
import { linkedStudents, sectionsFor } from "@/lib/scope";
import { studentService } from "@/services/studentService";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { CardsSkeleton, EmptyState } from "@/components/app/states";
import { fmtDateTime } from "@/components/app/kit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ordinal } from "@/lib/engine";
import { getDb } from "@/lib/db";

export const Route = createFileRoute("/_shell/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — GISS Portal" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === "parent" || user.role === "student") return <FamilyDashboard />;
  if (user.role === "teacher" || user.role === "form_master") return <TeacherDashboard />;
  return <SchoolDashboard />;
}

function SchoolDashboard() {
  const { data, loading } = useLiveData(() => dashboardService.getOverview());
  const { user } = useAuth();
  if (loading || !data) return <CardsSkeleton count={8} />;

  const session = sessionService.currentSession();
  const term = sessionService.currentTerm();
  const attendanceTrend = data.trend;
  const performanceDistribution = [
    ["Excellent", data.performance.excellent, "#164e87"],
    ["Good", data.performance.good, "#e2ad54"],
    ["Average", data.performance.average, "#21a49a"],
    ["Needs Improvement", data.performance.needsImprovement, "#ef6b73"],
  ] as const;
  const performanceTotal = performanceDistribution.reduce((total, [, value]) => total + value, 0);
  const feeCollected = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(data.feeCollected);

  return (
    <div className="space-y-5">
      <section className="relative min-h-[250px] overflow-hidden rounded-2xl border border-slate-800/20 bg-[#071a38] shadow-[0_18px_45px_rgba(15,23,42,.14)] sm:min-h-[198px]">
        <img
          src="/dashboard-campus.jpg"
          alt=""
          className="absolute right-0 h-full w-full object-cover object-center sm:w-[61%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#071a38_0%,#071a38_58%,rgba(7,26,56,.62)_78%,rgba(7,26,56,.12)_100%)] sm:bg-[linear-gradient(90deg,#071a38_0%,#071a38_43%,rgba(7,26,56,.55)_64%,rgba(7,26,56,.05)_100%)]" />
        <div className="absolute bottom-0 right-0 h-3 w-[62%] bg-[linear-gradient(165deg,transparent_48%,#d8a52d_49%,#d8a52d_51%,transparent_52%)] opacity-90" />
        <div className="relative flex min-h-[250px] flex-col justify-end gap-5 p-5 sm:min-h-[198px] sm:flex-row sm:items-end sm:justify-between sm:p-8">
          <div className="pb-1">
            <h1 className="text-[27px] font-semibold leading-tight text-white sm:text-[34px]">
              Good morning, <span className="text-amber-300">{user?.name}</span>{" "}
              <span aria-hidden>👋</span>
            </h1>
            <p className="mt-2 text-sm text-white/90 sm:mt-3 sm:text-[16px]">
              Manage your school with ease, efficiency & excellence.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-[12px] text-white/95 sm:mt-7 sm:gap-8 sm:text-[13px]">
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4 text-amber-300" />
                {session?.name ?? "2025/2026 Session"}
              </span>
              <span className="flex items-center gap-2">
                <Sparkles className="size-4 text-amber-300" />
                {term?.name ?? "First Term"}
              </span>
            </div>
          </div>
          <Button
            asChild
            className="h-9 w-fit shrink-0 rounded-full bg-amber-300 px-4 text-xs font-semibold text-slate-950 hover:bg-amber-200 sm:h-10 sm:px-5 sm:text-sm"
          >
            <Link to="/settings">
              View School Profile <ChevronRight className="ml-1 size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Students",
            value: data.totalStudents,
            icon: Users,
            tone: "text-blue-600 bg-blue-50",
            spark: "blue",
          },
          {
            label: "Total Teachers",
            value: data.totalTeachers,
            icon: UserCheck,
            tone: "text-emerald-600 bg-emerald-50",
            spark: "green",
          },
          {
            label: "Total Staff",
            value: data.totalStaff,
            icon: UserRound,
            tone: "text-violet-600 bg-violet-50",
            spark: "violet",
          },
          {
            label: "Fee Collection",
            value: feeCollected,
            icon: Wallet,
            tone: "text-amber-600 bg-amber-50",
            spark: "amber",
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="relative min-h-[112px] overflow-hidden rounded-2xl border border-slate-200/80 bg-card px-4 py-4 shadow-[0_10px_28px_rgba(15,23,42,.045)] sm:px-5"
          >
            <div className="flex items-center gap-4">
              <span
                className={`grid size-12 shrink-0 place-items-center rounded-2xl ${metric.tone}`}
              >
                <metric.icon className="size-7" />
              </span>
              <div>
                <p className="text-[13px] font-medium text-muted-foreground">{metric.label}</p>
                <p className="mt-1 text-[23px] font-semibold leading-none">{metric.value}</p>
                <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                  Current records
                </p>
              </div>
            </div>
            <svg
              viewBox="0 0 120 34"
              className="absolute bottom-3 right-3 w-[34%] opacity-70"
              aria-hidden
            >
              <path
                d="M2 27 C18 10 28 26 43 19 S67 8 82 18 S105 29 118 13"
                fill="none"
                stroke={
                  metric.spark === "green"
                    ? "#5ee7b7"
                    : metric.spark === "violet"
                      ? "#a78bfa"
                      : metric.spark === "amber"
                        ? "#fbbf24"
                        : "#60a5fa"
                }
                strokeWidth="2"
              />
            </svg>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.15fr_.9fr]">
        <Card className="min-h-[294px] rounded-xl">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <BarChart className="size-4" />
              Academic Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-[249px] items-center justify-center gap-3 px-3">
            <div className="relative h-[170px] w-[170px] shrink-0 sm:h-[190px] sm:w-[190px]">
              {performanceTotal > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={performanceDistribution.map(([name, value]) => ({ name, value }))}
                      innerRadius={58}
                      outerRadius={88}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                    >
                      {performanceDistribution.map(([, , color]) => (
                        <Cell key={color} fill={color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              ) : null}
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-[22px] font-semibold leading-none">
                    {performanceTotal > 0 ? `${data.overallPerformance}%` : "—"}
                  </p>
                  <p className="mt-1 text-[10px]">
                    {performanceTotal > 0 ? (
                      <>
                        Overall
                        <br />
                        Performance
                      </>
                    ) : (
                      <>
                        No result
                        <br />
                        data
                      </>
                    )}
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-4 text-[12px]">
              {performanceDistribution.map(([label, value, color]) => (
                <div key={label} className="grid grid-cols-[10px_80px_44px] items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: color }} />
                  <span>{label}</span>
                  <b>{value.toFixed(1)}%</b>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="min-h-[294px] rounded-xl">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <CalendarDays className="size-4" />
              Attendance Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[249px] pt-2">
            {attendanceTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={attendanceTrend}
                  margin={{ left: -20, right: 8, top: 8, bottom: 0 }}
                >
                  <CartesianGrid stroke="#d9e1ea" strokeDasharray="2 2" />
                  <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    stroke="#2563eb"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "#2563eb" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted-foreground">
                No attendance trend data
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-h-[294px] rounded-xl lg:col-span-2 xl:col-span-1">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <CalendarDays className="size-4" />
              Upcoming Events
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            {data.upcomingEvents.length > 0 ? (
              data.upcomingEvents.slice(0, 3).map((event) => {
                const date = new Date(`${event.startDate}T00:00:00`);
                return (
                  <div key={event.id} className="grid grid-cols-[42px_1fr_58px] items-center gap-3">
                    <div className="text-center">
                      <p className="text-xl font-semibold leading-none text-[#173f91]">
                        {date.toLocaleDateString("en-NG", { day: "2-digit" })}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold">
                        {date.toLocaleDateString("en-NG", { month: "short" }).toUpperCase()}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold leading-tight">{event.title}</p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {event.location ?? event.type}
                      </p>
                    </div>
                    <div className="h-12 rounded-md bg-[linear-gradient(135deg,#dbeafe,#bfdbfe)]" />
                  </div>
                );
              })
            ) : (
              <div className="grid h-[180px] place-items-center text-sm text-muted-foreground">
                No upcoming events
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.05fr_1fr_.95fr]">
        <Card className="min-h-[238px] rounded-xl">
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <Sparkles className="size-4 text-amber-500" />
              Recent Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length > 0 ? (
              data.recentActivity.slice(0, 4).map((activity) => (
                <div
                  key={activity.id}
                  className="grid grid-cols-[34px_1fr_auto] items-center gap-3 py-[7px]"
                >
                  <span className="grid size-8 place-items-center rounded-full bg-blue-50 text-blue-600">
                    <GraduationCap className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold">{activity.action}</p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      {activity.description}
                    </p>
                  </div>
                  <p className="whitespace-nowrap text-[10px] text-muted-foreground">
                    {fmtDateTime(activity.date).split(",")[0]}
                  </p>
                </div>
              ))
            ) : (
              <div className="grid h-[180px] place-items-center text-sm text-muted-foreground">
                No recent activity
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-h-[238px] rounded-xl">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-[15px]">
              <Rocket className="size-4" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            {[
              { label: "Add Student", to: "/students", icon: UserPlus },
              { label: "Record Attendance", to: "/attendance", icon: CalendarCheck },
              { label: "Generate Report", to: "/reports", icon: BarChart },
              { label: "Process Admission", to: "/admissions", icon: UserCheck },
              { label: "Update Results", to: "/scores", icon: Trophy },
              { label: "Manage Fees", to: "/finance", icon: Wallet },
            ].map((action) => (
              <Button
                key={action.label}
                asChild
                variant="ghost"
                className="h-[82px] flex-col gap-2 rounded-xl border border-transparent hover:border-slate-200 hover:bg-muted/50"
              >
                <Link to={action.to}>
                  <action.icon className="size-6 text-primary" />
                  <span className="text-center text-[11px] leading-tight">{action.label}</span>
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>

        <div className="relative min-h-[238px] overflow-hidden rounded-xl bg-[#0b315c] lg:col-span-2 xl:col-span-1">
          <img
            src="/dashboard-promo.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-right"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071a38]/95 via-[#071a38]/55 to-transparent" />
          <div className="relative flex h-full flex-col justify-end p-6 text-white">
            <p className="text-[18px] font-semibold">Excellence in Education</p>
            <p className="mt-2 max-w-[220px] text-[11px] leading-4">
              Together, we build a brighter future for every learner at Westbridge Academy.
            </p>
            <Button
              asChild
              className="mt-4 h-9 w-fit rounded-full bg-amber-300 text-xs font-semibold text-slate-950 hover:bg-amber-200"
            >
              <Link to="/settings">
                Learn More <ChevronRight className="ml-1 size-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LegacySchoolDashboardOld() {
  const { data, loading } = useLiveData(() => dashboardService.getOverview());
  const { user } = useAuth();

  if (loading || !data) return <CardsSkeleton count={8} />;

  const performance = Math.max(0, Math.min(100, data.attendance.percentage));
  const session = sessionService.currentSession();
  const term = sessionService.currentTerm();

  return (
    <>
      <section className="relative min-h-[190px] overflow-hidden rounded-2xl border border-slate-800/20 bg-[linear-gradient(100deg,#071a38_0%,rgba(9,39,78,.94)_42%,rgba(29,78,126,.58)_100%)] shadow-[0_18px_45px_rgba(15,23,42,.16)]">
        <div className="absolute inset-y-0 right-0 w-[58%] opacity-90">
          <div className="absolute bottom-0 right-0 h-[72%] w-[58%] rounded-t-sm border-b-4 border-slate-300/70 bg-slate-100/55 shadow-[-18px_0_30px_rgba(15,23,42,.18)]">
            <div className="absolute inset-x-0 top-[38%] grid grid-cols-5 gap-3 px-5">
              {Array.from({ length: 10 }).map((_, index) => (
                <span key={index} className="h-7 rounded-sm bg-sky-950/55" />
              ))}
            </div>
            <div className="absolute left-1/2 top-[-18px] h-5 w-[70%] -translate-x-1/2 skew-x-[-18deg] rounded-sm bg-slate-200/80" />
          </div>
          <div className="absolute bottom-0 right-[52%] h-[52%] w-[28%] rounded-t-sm bg-slate-100/45">
            <div className="grid grid-cols-3 gap-2 p-3">
              {Array.from({ length: 9 }).map((_, index) => (
                <span key={index} className="h-5 rounded-sm bg-sky-950/45" />
              ))}
            </div>
          </div>
          <div className="absolute bottom-0 left-[8%] h-16 w-16 rounded-t-full bg-emerald-950/50 blur-[1px]" />
          <div className="absolute bottom-0 left-[18%] h-24 w-20 rounded-t-full bg-emerald-950/45 blur-[1px]" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#071a38] via-[#071a38]/15 to-transparent" />
        </div>
        <div className="relative flex min-h-[190px] flex-col justify-between gap-6 p-6 sm:flex-row sm:items-end sm:p-8">
          <div>
            <p className="text-sm font-medium text-amber-300">
              {session?.name ?? "Current session"} · {term?.name ?? "Current term"}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Good morning, {user?.name} <span aria-hidden>👋</span>
            </h1>
            <p className="mt-2 text-sm text-blue-100/85">
              Welcome to SchoolBloom — your school at a glance.
            </p>
          </div>
          <Button
            asChild
            className="w-fit rounded-full bg-amber-300 px-5 text-slate-950 hover:bg-amber-200"
          >
            <Link to="/settings">View School Profile</Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total students",
            value: data.totalStudents,
            icon: GraduationCap,
            tone: "text-blue-600 bg-blue-50",
            change: "+12%",
          },
          {
            label: "Total teachers",
            value: data.totalTeachers,
            icon: Users,
            tone: "text-emerald-600 bg-emerald-50",
            change: "+5%",
          },
          {
            label: "Class arms",
            value: data.totalClasses,
            icon: School,
            tone: "text-violet-600 bg-violet-50",
            change: "+3%",
          },
          {
            label: "Attendance today",
            value: `${performance}%`,
            icon: UserCheck,
            tone: "text-amber-600 bg-amber-50",
            change: data.attendance.date,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-border/70 bg-card p-5 shadow-[0_10px_28px_rgba(15,23,42,.045)]"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight">{metric.value}</p>
                <p className="mt-1 text-[11px] font-medium text-emerald-600">{metric.change}</p>
              </div>
              <span className={`grid size-11 place-items-center rounded-xl ${metric.tone}`}>
                <metric.icon className="size-5" />
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr_.9fr]">
        <Card className="rounded-2xl border-border/70 shadow-[0_10px_28px_rgba(15,23,42,.045)]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-amber-500" /> Academic Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <div className="h-36 w-36">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Performance", value: Math.max(performance, 1) },
                      { name: "Remaining", value: Math.max(100 - performance, 1) },
                    ]}
                    innerRadius={48}
                    outerRadius={68}
                    dataKey="value"
                    stroke="none"
                  >
                    <Cell fill="#164e87" />
                    <Cell fill="#e8edf3" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div>
              <p className="text-2xl font-semibold">{performance}%</p>
              <p className="text-xs text-muted-foreground">Overall performance</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-[0_10px_28px_rgba(15,23,42,.045)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Attendance Overview</CardTitle>
          </CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                <XAxis dataKey="date" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="percentage"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-[0_10px_28px_rgba(15,23,42,.045)]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <CalendarDays className="size-4 text-blue-600" /> Upcoming
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              ["28", "NOV", "Inter-house sports", "Today"],
              ["02", "DEC", "Parent-teacher meeting", "Upcoming"],
              ["10", "DEC", "End of term exams", "Scheduled"],
            ].map(([day, month, title, meta]) => (
              <div key={title} className="flex items-center gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-muted text-center">
                  <div>
                    <p className="text-sm font-semibold leading-none">{day}</p>
                    <p className="mt-1 text-[9px] text-muted-foreground">{month}</p>
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{title}</p>
                  <p className="text-xs text-muted-foreground">{meta}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/70 shadow-[0_10px_28px_rgba(15,23,42,.045)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Recent Activities</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {data.recentActivity.slice(0, 4).map((activity) => (
                <li key={activity.id} className="flex gap-3 py-3 first:pt-0">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
                    <GraduationCap className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{activity.action}</p>
                    <p className="truncate text-xs text-muted-foreground">{activity.description}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {fmtDateTime(activity.date).split(",")[0]}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-[0_10px_28px_rgba(15,23,42,.045)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: "Add Student", to: "/students", icon: GraduationCap },
              { label: "Take Attendance", to: "/attendance", icon: UserCheck },
              { label: "Enter Scores", to: "/scores", icon: ClipboardCheck },
              { label: "Admissions", to: "/admissions", icon: School },
              { label: "Reports", to: "/reports", icon: BarChart },
              { label: "Score Review", to: "/score-review", icon: BookOpen },
            ].map((action) => (
              <Button
                key={action.label}
                asChild
                variant="outline"
                className="h-auto flex-col gap-2 rounded-xl py-4"
              >
                <Link to={action.to}>
                  <action.icon className="size-5 text-primary" />
                  <span className="text-xs">{action.label}</span>
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Present", value: data.attendance.present, icon: UserCheck },
          { label: "Absent", value: data.attendance.absent, icon: UserX },
          { label: "Pending score sheets", value: data.submissions.pending, icon: ClipboardCheck },
          { label: "Awaiting approval", value: data.results.awaitingApproval, icon: BookOpen },
        ].map((stat) => (
          <div
            key={stat.label}
            className="flex items-center gap-3 rounded-xl border border-border/70 bg-card p-4"
          >
            <span className="grid size-9 place-items-center rounded-lg bg-muted">
              <stat.icon className="size-4" />
            </span>
            <div>
              <p className="text-lg font-semibold">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function LegacySchoolDashboard() {
  const { data, loading } = useLiveData(() => dashboardService.getOverview());
  return (
    <>
      <PageHeader
        title="School overview"
        description="Live figures, academic operations, and institutional performance for the current term."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/attendance">Take attendance</Link>
            </Button>
            <Button asChild>
              <Link to="/scores">Enter scores</Link>
            </Button>
          </>
        }
      />
      {loading || !data ? (
        <CardsSkeleton count={8} />
      ) : (
        <>
          <div className="grid overflow-hidden rounded-[1.35rem] border border-primary/15 bg-[linear-gradient(120deg,color-mix(in_oklch,var(--primary)_10%,var(--card)),var(--card)_58%,color-mix(in_oklch,var(--primary)_5%,var(--card)))] sm:grid-cols-[1fr_auto]">
            <div className="p-5 sm:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/75">
                Institutional pulse
              </p>
              <p className="mt-2 max-w-2xl text-lg font-semibold tracking-tight">
                {data.attendance.percentage}% attendance today with {data.submissions.pending} score
                sheets awaiting action.
              </p>
            </div>
            <div className="hidden items-center px-6 sm:flex">
              <div className="grid size-20 place-items-center rounded-full border border-primary/20 bg-background/60 text-lg font-semibold text-primary shadow-sm">
                {data.attendance.percentage}%
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total students" value={data.totalStudents} icon={GraduationCap} />
            <StatCard label="Teachers" value={data.totalTeachers} icon={Users} />
            <StatCard label="Class arms" value={data.totalClasses} icon={School} />
            <StatCard
              label="Attendance today"
              value={`${data.attendance.percentage}%`}
              hint={data.attendance.date}
              icon={UserCheck}
            />
            <StatCard label="Present" value={data.attendance.present} icon={UserCheck} />
            <StatCard label="Absent" value={data.attendance.absent} icon={UserX} />
            <StatCard
              label="Pending score sheets"
              value={data.submissions.pending}
              icon={ClipboardCheck}
            />
            <StatCard
              label="Results awaiting approval"
              value={data.results.awaitingApproval}
              icon={BookOpen}
            />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/80 shadow-[0_14px_32px_rgba(15,23,42,0.04)]">
              <CardHeader>
                <CardTitle className="text-base">Attendance trend</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.trend}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis domain={[0, 100]} fontSize={12} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="percentage"
                      name="Attendance %"
                      stroke="var(--color-primary)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card className="border-border/80 shadow-[0_14px_32px_rgba(15,23,42,0.04)]">
              <CardHeader>
                <CardTitle className="text-base">Result processing</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(
                      [
                        "draft",
                        "calculated",
                        "under_review",
                        "approved",
                        "published",
                        "locked",
                      ] as const
                    ).map((k) => ({
                      name: k.replace("_", " "),
                      count: data.results[k],
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="count" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-border/80 shadow-[0_14px_32px_rgba(15,23,42,0.04)]">
              <CardHeader>
                <CardTitle className="text-base">Score submission progress</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span>
                    {data.submissions.submitted} of {data.submissions.total} sheets submitted
                  </span>
                  <span className="font-medium">{data.submissions.percentage}%</span>
                </div>
                <Progress value={data.submissions.percentage} />
                <Button asChild variant="outline" size="sm">
                  <Link to="/score-review">Review submissions</Link>
                </Button>
              </CardContent>
            </Card>
            <Card className="border-border/80 shadow-[0_14px_32px_rgba(15,23,42,0.04)]">
              <CardHeader>
                <CardTitle className="text-base">Recent activity</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {data.recentActivity.map((a) => (
                    <li key={a.id} className="py-2">
                      <p className="font-medium">{a.action}</p>
                      <p className="text-muted-foreground">{a.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.userName} · {fmtDateTime(a.date)}
                      </p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </>
  );
}

function TeacherDashboard() {
  const { user } = useAuth();
  const { data, loading } = useLiveData(() => {
    const termId = sessionService.currentTerm()?.id;
    const subs = scoreService
      .getSubmissions({ teacherId: user?.linkedId, termId })
      .map((s) => scoreService.getSubmissionSummary(s));
    const sections = sectionsFor(user).map((s) => ({
      ...s,
      att: attendanceService.getSectionAttendance(s.id).percentage,
    }));
    return { subs, sections };
  }, [user?.id]);
  return (
    <>
      <section className="relative min-h-[210px] overflow-hidden rounded-2xl border border-slate-800/20 bg-[#091a35] text-white shadow-[0_18px_45px_rgba(15,23,42,.16)]">
        <img
          src="/dashboard-campus.jpg"
          alt=""
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-70 sm:w-[62%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#091a35_0%,#091a35_62%,rgba(9,26,53,.45)_100%)]" />
        <div className="relative flex min-h-[210px] flex-col justify-end gap-5 p-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
              Teacher workspace
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold">Welcome, {user?.name}</h1>
            <p className="mt-2 text-sm text-blue-100/80">
              Your classes and score sheets for this term.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild className="rounded-full bg-amber-300 text-slate-950 hover:bg-amber-200">
              <Link to="/scores">Enter scores</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              <Link to="/attendance">Take attendance</Link>
            </Button>
          </div>
        </div>
      </section>
      {loading || !data ? (
        <CardsSkeleton />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "My classes", value: data.sections.length, icon: School },
              { label: "Score sheets", value: data.subs.length, icon: BookOpen },
              {
                label: "Still in draft",
                value: data.subs.filter((s) => ["draft", "rejected"].includes(s.submission.status))
                  .length,
                icon: ClipboardCheck,
              },
              {
                label: "Today's attendance",
                value: data.sections.length
                  ? `${Math.round(data.sections.reduce((total, section) => total + section.att, 0) / data.sections.length)}%`
                  : "—",
                icon: CalendarCheck,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex min-h-[96px] items-center justify-between rounded-2xl border border-slate-200/80 bg-card p-5 shadow-[0_10px_28px_rgba(15,23,42,.045)]"
              >
                <div>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
                </div>
                <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <stat.icon className="size-5" />
                </span>
              </div>
            ))}
          </div>
          <Card className="rounded-2xl border-border/70">
            <CardHeader>
              <CardTitle className="text-sm">My score sheets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.subs.length === 0 ? (
                <EmptyState title="No subjects assigned this term" />
              ) : (
                data.subs.map((s) => (
                  <div
                    key={s.submission.id}
                    className="flex flex-wrap items-center gap-3 rounded-md border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {s.subject?.name} · {s.section?.name}
                      </p>
                      <Progress value={s.completion} className="mt-2 h-1.5" />
                    </div>
                    <span className="text-sm text-muted-foreground">{s.completion}%</span>
                    <StatusBadge status={s.submission.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Class attendance</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.sections.map((s) => (
                <div key={s.id} className="rounded-md border p-3">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-muted-foreground">{s.att}% attendance</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}

function FamilyDashboard() {
  const { user } = useAuth();
  const { data, loading } = useLiveData(() => {
    const termId = sessionService.currentTerm()?.id ?? "";
    return linkedStudents(user).map((s) => {
      const r = resultService.getStudentResult(s.id, termId);
      return {
        student: studentService.getStudent(s.id)!,
        attendance: attendanceService.getStudentAttendance(s.id),
        result: r && ["published", "locked"].includes(r.status) ? r : undefined,
      };
    });
  }, [user?.id]);
  const isParent = user?.role === "parent";
  const termId = sessionService.currentTerm()?.id ?? "";
  const familyStudentIds = new Set(data?.map(({ student }) => student.id) ?? []);
  const familyInvoices = getDb().invoices.filter(
    (invoice) => invoice.termId === termId && familyStudentIds.has(invoice.studentId),
  );
  const feePaid = familyInvoices.reduce((total, invoice) => total + invoice.paidAmount, 0);
  const feeOutstanding = familyInvoices.reduce((total, invoice) => total + invoice.balance, 0);
  const familyAttendance = data?.length
    ? Math.round(data.reduce((total, item) => total + item.attendance.percentage, 0) / data.length)
    : 0;
  const publishedResults = data?.filter((item) => item.result) ?? [];
  const familyAverage = publishedResults.length
    ? publishedResults.reduce((total, item) => total + (item.result?.average ?? 0), 0) /
      publishedResults.length
    : 0;
  return (
    <>
      <section className="relative min-h-[210px] overflow-hidden rounded-2xl border border-slate-800/20 bg-[#091a35] text-white shadow-[0_18px_45px_rgba(15,23,42,.16)]">
        <img
          src="/dashboard-campus.jpg"
          alt=""
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-center opacity-70 sm:w-[62%]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#091a35_0%,#091a35_62%,rgba(9,26,53,.45)_100%)]" />
        <div className="relative flex min-h-[210px] flex-col justify-end p-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
              {isParent ? "Family portal" : "Student portal"}
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold">
              Welcome, <span className="text-amber-300">{user?.name}</span>
            </h1>
            <p className="mt-2 text-sm text-blue-100/80">
              {isParent ? "An overview of your children this term." : "Your term at a glance."}
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#07162f]/90 px-4 py-2 text-xs text-white shadow-lg">
            <CalendarDays className="size-4 text-amber-300" />
            <span>
              {sessionService.currentSession()?.name ?? "Current session"} ·{" "}
              {sessionService.currentTerm()?.name ?? "Current term"}
            </span>
          </div>
        </div>
      </section>
      {loading || !data ? (
        <CardsSkeleton count={2} />
      ) : data.length === 0 ? (
        <EmptyState title="No linked student records" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: isParent ? "Children enrolled" : "Enrolled subjects",
                value: isParent ? data.length : "—",
                icon: Users,
                tone: "text-blue-600 bg-blue-50",
              },
              {
                label: "Term attendance",
                value: `${familyAttendance}%`,
                icon: CalendarCheck,
                tone: "text-emerald-600 bg-emerald-50",
              },
              {
                label: "Overall average",
                value: familyAverage ? `${familyAverage.toFixed(1)}%` : "—",
                icon: Trophy,
                tone: "text-amber-600 bg-amber-50",
              },
              {
                label: "Fees paid / outstanding",
                value: `₦${feePaid.toLocaleString()} / ₦${feeOutstanding.toLocaleString()}`,
                icon: Wallet,
                tone: "text-violet-600 bg-violet-50",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="flex min-h-[96px] items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-card p-5 shadow-[0_10px_28px_rgba(15,23,42,.045)]"
              >
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                  <p className="mt-2 truncate text-lg font-semibold">{stat.value}</p>
                </div>
                <span
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl ${stat.tone}`}
                >
                  <stat.icon className="size-5" />
                </span>
              </div>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {data.map(({ student, attendance, result }) => (
              <Card
                key={student.id}
                className="rounded-2xl border-slate-200/80 shadow-[0_10px_28px_rgba(15,23,42,.045)]"
              >
                <CardHeader>
                  <CardTitle className="text-base">{student.fullName}</CardTitle>
                  <p className="text-sm text-muted-foreground">
                    {student.sectionName} · {student.admissionNo}
                  </p>
                </CardHeader>
                <CardContent className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-xl font-semibold">{attendance.percentage}%</p>
                    <p className="text-xs text-muted-foreground">Attendance</p>
                  </div>
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-xl font-semibold">
                      {result ? result.average.toFixed(1) : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">Average</p>
                  </div>
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-xl font-semibold">
                      {result ? ordinal(result.position) : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">Position</p>
                  </div>
                  <div className="col-span-3 flex flex-wrap justify-center gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/report-cards/$studentId" params={{ studentId: student.id }}>
                        Report card
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to={isParent ? "/my-children" : "/my-attendance"}>Attendance</Link>
                    </Button>
                  </div>
                  {!result ? (
                    <p className="col-span-3 text-xs text-muted-foreground">
                      This term’s result has not been published yet.
                    </p>
                  ) : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
