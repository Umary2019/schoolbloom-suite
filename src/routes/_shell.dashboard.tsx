import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  School,
  UserCheck,
  UserX,
  Users,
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
  return (
    <>
      <PageHeader title="School overview" description="Live figures for the current term." />
      {loading || !data ? (
        <CardsSkeleton count={8} />
      ) : (
        <>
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
      <PageHeader
        title={`Welcome, ${user?.name}`}
        description="Your classes and score sheets for this term."
        actions={
          <>
            <Button asChild>
              <Link to="/scores">Enter scores</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/attendance">Take attendance</Link>
            </Button>
          </>
        }
      />
      {loading || !data ? (
        <CardsSkeleton />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="My classes" value={data.sections.length} icon={School} />
            <StatCard label="Score sheets" value={data.subs.length} icon={BookOpen} />
            <StatCard
              label="Still in draft"
              value={
                data.subs.filter((s) => ["draft", "rejected"].includes(s.submission.status)).length
              }
              icon={ClipboardCheck}
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">My score sheets</CardTitle>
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
  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.name}`}
        description={
          isParent ? "An overview of your children this term." : "Your term at a glance."
        }
      />
      {loading || !data ? (
        <CardsSkeleton count={2} />
      ) : data.length === 0 ? (
        <EmptyState title="No linked student records" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map(({ student, attendance, result }) => (
            <Card key={student.id}>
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
                  <p className="text-xl font-semibold">{result ? ordinal(result.position) : "—"}</p>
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
      )}
    </>
  );
}
