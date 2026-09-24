import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Calendar, FileText, GraduationCap, UserCheck, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { studentService } from "@/services/studentService";
import { attendanceService } from "@/services/attendanceService";
import { resultService } from "@/services/resultService";
import { reportCardService } from "@/services/reportCardService";
import { sessionService } from "@/services/schoolService";
import { linkedStudents } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { StatusBadge } from "@/components/app/StatusBadge";
import { DataTable, fmtDate } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ordinal } from "@/lib/engine";

export const Route = createFileRoute("/_shell/my-children")({
  head: () => ({ meta: [{ title: "My Children — GISS Parent Portal" }] }),
  component: MyChildrenPage,
});

function MyChildrenPage() {
  const { user } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState("");

  const { data, loading } = useLiveData(() => {
    const children = linkedStudents(user).map((s) => studentService.getStudent(s.id)!);
    const term = sessionService.currentTerm();
    const activeChildId = selectedChildId || children[0]?.id || "";
    const activeChild = children.find((c) => c.id === activeChildId);

    const attendance = activeChild ? attendanceService.getStudentAttendance(activeChild.id) : null;
    const results = activeChild ? resultService.getStudentResults(activeChild.id) : [];
    const reportCards = activeChild ? reportCardService.list({ studentId: activeChild.id }) : [];

    return {
      children,
      term,
      activeChild,
      attendance,
      results,
      reportCards,
    };
  }, [user?.id, selectedChildId]);

  if (loading) return <TableSkeleton />;
  if (!data?.children.length) {
    return (
      <EmptyState
        title="No linked children found"
        description="There are currently no student records linked to your parent guardian account."
      />
    );
  }

  const { children, activeChild, attendance, results, reportCards } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Children"
        description="Monitor academic performance, attendance, and report cards for your children."
      />

      {/* Children Switcher Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {children.map((c) => {
          const isSelected = c.id === activeChild?.id;
          return (
            <Card
              key={c.id}
              onClick={() => setSelectedChildId(c.id)}
              className={`cursor-pointer transition-all border-2 ${
                isSelected
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary font-bold">
                      {c.firstName[0]}
                    </span>
                    <div>
                      <p className="font-semibold text-foreground">{c.fullName}</p>
                      <p className="text-xs text-muted-foreground">
                        {c.sectionName} · {c.admissionNo}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {activeChild && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Current Attendance Rate"
              value={attendance ? `${attendance.percentage}%` : "—"}
              icon={Calendar}
            />
            <StatCard label="Days Present" value={attendance?.present ?? 0} icon={UserCheck} />
            <StatCard label="Terminal Results" value={results.length} icon={GraduationCap} />
          </div>

          <Tabs defaultValue="results" className="space-y-4">
            <TabsList className="grid w-full max-w-md grid-cols-3">
              <TabsTrigger value="results">Academic Results</TabsTrigger>
              <TabsTrigger value="attendance">Daily Attendance</TabsTrigger>
              <TabsTrigger value="reports">Report Cards</TabsTrigger>
            </TabsList>

            <TabsContent value="results">
              <Card className="gap-0 py-0">
                <CardHeader className="border-b px-4 py-3">
                  <CardTitle className="text-base">{activeChild.fullName}&apos;s Results</CardTitle>
                </CardHeader>
                {results.length === 0 ? (
                  <EmptyState title="No results published for this student yet." />
                ) : (
                  <DataTable
                    rows={results}
                    rowKey={(r) => r.id}
                    columns={[
                      {
                        header: "Term",
                        cell: (r) => sessionService.getTerm(r.termId)?.name ?? "Current Term",
                      },
                      {
                        header: "Total Score",
                        cell: (r) => <span className="font-bold font-mono">{r.totalScore}</span>,
                      },
                      {
                        header: "Average",
                        cell: (r) => (
                          <span className="font-mono font-bold text-primary">
                            {r.average.toFixed(1)}%
                          </span>
                        ),
                      },
                      {
                        header: "Position",
                        cell: (r) => <span className="font-extrabold">{ordinal(r.position)}</span>,
                      },
                      {
                        header: "Attendance",
                        cell: (r) => `${r.attendancePercentage}%`,
                      },
                      {
                        header: "Status",
                        cell: (r) => <StatusBadge status={r.status} />,
                      },
                      {
                        header: "Action",
                        cell: (r) => (
                          <Button asChild size="sm" variant="outline">
                            <Link
                              to="/report-cards/$studentId"
                              params={{ studentId: activeChild.id }}
                            >
                              <FileText className="mr-1 size-3.5" /> View Report
                            </Link>
                          </Button>
                        ),
                      },
                    ]}
                  />
                )}
              </Card>
            </TabsContent>

            <TabsContent value="attendance">
              <Card className="gap-0 py-0">
                <CardHeader className="border-b px-4 py-3">
                  <CardTitle className="text-base">
                    {activeChild.fullName}&apos;s Attendance Logs
                  </CardTitle>
                </CardHeader>
                {attendance?.records.length === 0 ? (
                  <EmptyState title="No attendance recorded yet." />
                ) : (
                  <DataTable
                    rows={attendance?.records ?? []}
                    rowKey={(r) => r.id}
                    columns={[
                      { header: "Date", cell: (r) => fmtDate(r.date) },
                      { header: "Status", cell: (r) => <StatusBadge status={r.status} /> },
                      { header: "Note", cell: (r) => r.note || "—" },
                    ]}
                  />
                )}
              </Card>
            </TabsContent>

            <TabsContent value="reports">
              <Card className="gap-0 py-0">
                <CardHeader className="border-b px-4 py-3">
                  <CardTitle className="text-base">
                    {activeChild.fullName}&apos;s Official Terminal Reports
                  </CardTitle>
                </CardHeader>
                <div className="p-4">
                  <Button asChild>
                    <Link to="/report-cards/$studentId" params={{ studentId: activeChild.id }}>
                      <FileText className="mr-2 size-4" /> Open Full Printable Report Card
                    </Link>
                  </Button>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
