import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertCircle, Calendar, Download, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLiveData } from "@/hooks/useLiveData";
import { attendanceService } from "@/services/attendanceService";
import { studentService } from "@/services/studentService";
import { classService } from "@/services/schoolService";
import { sectionsFor, sectionOptions } from "@/lib/scope";
import { PageHeader } from "@/components/app/PageHeader";
import { StatCard } from "@/components/app/StatCard";
import { DataTable, downloadCsv, SelectField, toCsv } from "@/components/app/kit";
import { EmptyState, TableSkeleton } from "@/components/app/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_shell/attendance/history")({
  head: () => ({ meta: [{ title: "Attendance History — GISS Portal" }] }),
  component: AttendanceHistoryPage,
});

function AttendanceHistoryPage() {
  const { user } = useAuth();
  const [selectedSection, setSelectedSection] = useState("");

  const { data, loading } = useLiveData(() => {
    const sections = sectionsFor(user);
    const secId = selectedSection || sections[0]?.id;
    if (!secId) return { sections: [], sectionAttendance: null, students: [] };

    const sectionAttendance = attendanceService.getSectionAttendance(secId);
    const students = studentService.getBySection(secId).map((s) => {
      const att = attendanceService.getStudentAttendance(s.id);
      return {
        ...s,
        percentage: att.percentage,
        absent: att.absent,
        present: att.present,
        late: att.late,
        excused: att.excused,
      };
    });

    return {
      sections,
      sectionAttendance,
      students,
    };
  }, [user?.id, selectedSection]);

  const frequentAbsentees = useMemo(() => {
    if (!data?.students) return [];
    return [...data.students].sort((a, b) => b.absent - a.absent).slice(0, 10);
  }, [data?.students]);

  function exportHistory() {
    if (!data?.sectionAttendance) return;
    const headers = ["Date", "Present", "Absent", "Late", "Total Marked", "Percentage"];
    const rows = data.sectionAttendance.days.map((d) => [
      d.date,
      d.present,
      d.absent,
      d.late,
      d.total,
      `${d.percentage}%`,
    ]);
    downloadCsv("attendance_history.csv", toCsv(headers, rows));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance History"
        description="Historical attendance logs, class percentages, and absentee monitoring."
        actions={
          <Button
            variant="outline"
            onClick={exportHistory}
            disabled={!data?.sectionAttendance?.days.length}
          >
            <Download className="mr-2 size-4" /> Export Log
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <label className="text-xs font-medium text-muted-foreground">Select Class Arm</label>
          <div className="mt-1">
            <SelectField
              value={selectedSection || data?.sections[0]?.id || ""}
              onChange={setSelectedSection}
              options={sectionOptions(data?.sections ?? [])}
            />
          </div>
        </div>
        <StatCard
          label="Class Attendance Rate"
          value={data?.sectionAttendance ? `${data.sectionAttendance.percentage}%` : "—"}
          icon={Calendar}
        />
        <StatCard
          label="Days Recorded"
          value={data?.sectionAttendance?.days.length ?? 0}
          icon={Users}
        />
      </div>

      {loading ? (
        <TableSkeleton />
      ) : (
        <Tabs defaultValue="daily" className="space-y-4">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="daily">Daily Attendance Logs</TabsTrigger>
            <TabsTrigger value="absentees">Frequent Absentees</TabsTrigger>
          </TabsList>

          <TabsContent value="daily">
            <Card className="gap-0 py-0">
              <CardHeader className="border-b px-4 py-3">
                <CardTitle className="text-base">Daily Attendance Trend</CardTitle>
              </CardHeader>
              <DataTable
                rows={data?.sectionAttendance?.days ?? []}
                rowKey={(r) => r.date}
                empty={<EmptyState title="No attendance logs recorded for this class arm yet." />}
                columns={[
                  { header: "Date", cell: (r) => <span className="font-medium">{r.date}</span> },
                  {
                    header: "Present",
                    cell: (r) => (
                      <span className="text-emerald-600 font-semibold">{r.present}</span>
                    ),
                  },
                  {
                    header: "Absent",
                    cell: (r) => <span className="text-red-600 font-semibold">{r.absent}</span>,
                  },
                  {
                    header: "Late",
                    cell: (r) => <span className="text-amber-600 font-semibold">{r.late}</span>,
                  },
                  { header: "Total Recorded", cell: (r) => r.total },
                  {
                    header: "Attendance Rate",
                    cell: (r) => <span className="font-bold">{r.percentage}%</span>,
                  },
                ]}
              />
            </Card>
          </TabsContent>

          <TabsContent value="absentees">
            <Card className="gap-0 py-0">
              <CardHeader className="border-b px-4 py-3">
                <CardTitle className="text-base">Students with Highest Absence Count</CardTitle>
              </CardHeader>
              <DataTable
                rows={frequentAbsentees}
                rowKey={(r) => r.id}
                empty={<EmptyState title="No absence records found." />}
                columns={[
                  {
                    header: "Student",
                    cell: (r) => (
                      <Link
                        to="/students/$studentId"
                        params={{ studentId: r.id }}
                        className="font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {r.fullName}
                      </Link>
                    ),
                  },
                  { header: "Admission No", cell: (r) => r.admissionNo },
                  {
                    header: "Days Absent",
                    cell: (r) => <span className="font-bold text-red-600">{r.absent}</span>,
                  },
                  { header: "Days Present", cell: (r) => r.present },
                  {
                    header: "Attendance Rate",
                    cell: (r) => <span className="font-semibold">{r.percentage}%</span>,
                  },
                  {
                    header: "Action",
                    cell: (r) => (
                      <Button asChild size="sm" variant="ghost">
                        <Link to="/students/$studentId" params={{ studentId: r.id }}>
                          View History
                        </Link>
                      </Button>
                    ),
                  },
                ]}
              />
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
